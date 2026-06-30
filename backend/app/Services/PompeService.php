<?php

namespace App\Services;

use App\Jobs\ArretPompeJob;
use App\Models\ArrosageProgramme;
use App\Models\Arrosage;
use App\Models\HistoriqueArrosage;
use App\Models\Parcelle;
use Illuminate\Support\Facades\Log;
use PhpMqtt\Client\Facades\MQTT;

class PompeService
{
    /**
     * Demarre la pompe via MQTT et planifie son arret.
     */
    public function demarrer(int $parcelle_id, float $duree_minutes, float $volume_litres, string $declenche_par = 'automatique', ?int $arrosageProgrammeId = null): void
    {
        if ($this->estActive($parcelle_id)) {
            return;
        }

        try {
            $topic_id = \Illuminate\Support\Facades\Cache::get("esp32_topic_for_parcelle_{$parcelle_id}", $parcelle_id);
            MQTT::connection()->publish("agrosmart/pompes/{$topic_id}", json_encode([
                'action' => 'demarrer_pompe',
                'duree_minutes' => $duree_minutes,
            ]));
        } catch (\Throwable $error) {
            Log::warning('Commande pompe ON enregistree sans MQTT', [
                'parcelle_id' => $parcelle_id,
                'message' => $error->getMessage(),
            ]);
        }

        $arrosage = Arrosage::create([
            'parcelle_id' => $parcelle_id,
            'decision_id' => null,
            'volume_litres' => $volume_litres,
            'duree_minutes' => $duree_minutes,
            'declenche_par' => $declenche_par,
            'debut_arrosage' => now(),
        ]);

        $parcelle = Parcelle::with('cultureActive')->find($parcelle_id);
        if ($parcelle?->cultureActive) {
            HistoriqueArrosage::create([
                'parcelle_id' => $parcelle_id,
                'culture_id' => $parcelle->cultureActive->id,
                'arrosage_programme_id' => $arrosageProgrammeId,
                'decision_id' => $arrosage->decision_id,
                'type_declenchement' => $declenche_par,
                'volume_litres' => $volume_litres,
                'duree_minutes' => $duree_minutes,
                'debut_arrosage' => $arrosage->debut_arrosage,
                'commande_mqtt_on' => now(),
                'created_at' => now(),
            ]);
        }

        ArretPompeJob::dispatch($parcelle_id)->delay(now()->addSeconds(round($duree_minutes * 60)));
    }

    /**
     * Arrete la pompe via MQTT et cloture l'arrosage actif.
     */
    public function arreter(int $parcelle_id): ?Arrosage
    {
        try {
            $topic_id = \Illuminate\Support\Facades\Cache::get("esp32_topic_for_parcelle_{$parcelle_id}", $parcelle_id);
            MQTT::connection()->publish("agrosmart/pompes/{$topic_id}", json_encode([
                'action' => 'arreter_pompe',
            ]));
        } catch (\Throwable $error) {
            Log::warning('Commande pompe OFF enregistree sans MQTT', [
                'parcelle_id' => $parcelle_id,
                'message' => $error->getMessage(),
            ]);
        }

        $arrosage = Arrosage::where('parcelle_id', $parcelle_id)
            ->whereNull('fin_arrosage')
            ->latest('debut_arrosage')
            ->first();

        $arrosage?->update(['fin_arrosage' => now()]);
        if ($arrosage) {
            $historique = HistoriqueArrosage::where('parcelle_id', $parcelle_id)
                ->whereNull('fin_arrosage')
                ->latest('debut_arrosage')
                ->first();

            $historique?->update([
                    'fin_arrosage' => now(),
                    'commande_mqtt_off' => now(),
                ]);

            if ($historique?->arrosage_programme_id) {
                ArrosageProgramme::where('id', $historique->arrosage_programme_id)->update([
                    'statut' => 'effectue',
                    'volume_reel_litres' => $arrosage->volume_litres,
                    'duree_reelle_minutes' => $arrosage->duree_minutes,
                ]);
            }
        }

        return $arrosage;
    }

    public function estActive(int $parcelle_id): bool
    {
        return Arrosage::where('parcelle_id', $parcelle_id)->whereNull('fin_arrosage')->exists();
    }

    public function estimerNiveauReservoir(Parcelle $parcelle): float
    {
        if ($parcelle->niveau_reservoir !== null) {
            return (float) $parcelle->niveau_reservoir;
        }

        $capacite = max(1, config('agrosmart.reservoir_capacite_litres', 1000));
        $consomme = Arrosage::where('parcelle_id', $parcelle->id)
            ->where('debut_arrosage', '>=', today())
            ->sum('volume_litres');

        return max(0, round((($capacite - (float) $consomme) / $capacite) * 100, 1));
    }
}
