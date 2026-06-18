<?php

namespace App\Jobs;

use App\Models\ArrosageProgramme;
use App\Models\DecisionArrosage;
use App\Services\PompeService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class ExecuterArrosageProgrammeJob implements ShouldQueue
{
    use Queueable;

    /**
     * Declenche les arrosages programmes dans l'heure suivante.
     */
    public function handle(PompeService $pompeService): void
    {
        $decisions = DecisionArrosage::whereIn('type_decision', ['arrosage_programme', 'arrosage_preventif'])
            ->where('executee', false)
            ->whereNotNull('heure_programmee')
            ->get()
            ->filter(function ($decision) {
                $heure = now()->setTimeFromTimeString((string) $decision->heure_programmee);
                return $heure->between(now(), now()->addHour());
            });

        foreach ($decisions as $decision) {
            $pompeService->demarrer($decision->parcelle_id, max(5, (int) ceil((float) $decision->volume_litres / 20)), (float) $decision->volume_litres);
            $decision->update(['executee' => true]);
        }

        $manuels = ArrosageProgramme::where('statut', 'planifie')
            ->whereDate('date_arrosage', '<=', today())
            ->get()
            ->filter(function ($programme) {
                $heure = now()->setTimeFromTimeString((string) $programme->heure_arrosage);

                return $heure->between(now(), now()->addHour());
            });

        foreach ($manuels as $programme) {
            $programme->update([
                'statut' => 'en_cours',
                'commande_mqtt_envoyee' => true,
            ]);

            $pompeService->demarrer(
                $programme->parcelle_id,
                (int) $programme->duree_minutes,
                (float) $programme->volume_estime_litres,
                'programme',
                $programme->id,
            );
        }
    }
}
