<?php

namespace App\Services;

use App\Jobs\AnalyserCapteursJob;
use App\Jobs\RecalculerProgrammeJob;
use App\Models\LectureCapteur;
use App\Models\Parcelle;
use Illuminate\Support\Facades\Log;
use PhpMqtt\Client\Facades\MQTT;

class MqttService
{
    public function __construct(
        private NotificationService $notificationService,
        private PompeService $pompeService,
    ) {
    }

    /**
     * Ecoute les donnees de l'ESP32 sur le topic champ/capteurs.
     */
    public function ecouterCapteurs(): void
    {
        /** @var \PhpMqtt\Client\MqttClient $mqtt */
        $mqtt = MQTT::connection();
        $mqtt->subscribe('agrosmart/sensors/+', function (string $topic, string $message) {
            $this->traiterMessageCapteurs($topic, $message);
        });
        $mqtt->loop(true);
    }

    /**
     * Decode le JSON ESP32, sauvegarde la lecture et lance l'analyse.
     */
    public function traiterMessageCapteurs(string $topic, string $message): ?LectureCapteur
    {
        // Extract parcelle_id from topic e.g. agrosmart/sensors/5
        $parts = explode('/', $topic);
        $parcelle_id = end($parts);

        $payload = json_decode($message, true);
        if (! is_array($payload) || ! isset($payload['humidite'], $payload['vent'], $payload['luminosite'])) {
            Log::warning('Payload MQTT capteurs invalide', ['message' => $message, 'topic' => $topic]);

            return null;
        }

        $parcelle = Parcelle::with('user')->find($parcelle_id);
        if (! $parcelle) {
            Log::warning('Parcelle MQTT inconnue', ['champ_id' => $parcelle_id]);

            return null;
        }

        $lecturePrecedente = $parcelle->lecturesCapteurs()->latest('lu_le')->first();
        $avant = $parcelle->lecturesCapteurs()->where('lu_le', '>=', now()->subHour())->oldest('lu_le')->first();

        $lecture = LectureCapteur::create([
            'parcelle_id' => $parcelle->id,
            'humidite_sol' => $payload['humidite'],
            'temperature' => $payload['temperature'] ?? null,
            'vitesse_vent' => $payload['vent'],
            'luminosite' => $payload['luminosite'],
            'source' => 'esp32',
            'lu_le' => now(),
        ]);

        if (array_key_exists('niveau_reservoir', $payload)) {
            $niveau = max(0, min(100, (float) $payload['niveau_reservoir']));
            $parcelle->update(['niveau_reservoir' => $niveau]);

            if ($niveau <= config('agrosmart.reservoir_seuil_alerte_pct', 15)) {
                $this->notificationService->notifierReservoirVide($parcelle->user, $parcelle, $niveau);
            }
        }

        $this->detecterFuite($parcelle, $lecture, $lecturePrecedente);

        if ($avant && ((float) $lecture->humidite_sol - (float) $avant->humidite_sol) > 20) {
            $culture = $parcelle->cultureActive;
            if ($culture) {
                RecalculerProgrammeJob::dispatch($culture->id, $parcelle->id, 100);
            }
        }

        AnalyserCapteursJob::dispatch($parcelle->id);

        return $lecture;
    }

    private function detecterFuite(Parcelle $parcelle, LectureCapteur $lecture, ?LectureCapteur $precedente): void
    {
        if (! $precedente || ! $this->pompeService->estActive($parcelle->id)) {
            return;
        }

        $minutes = $precedente->lu_le->diffInMinutes($lecture->lu_le);
        $chute = (float) $precedente->humidite_sol - (float) $lecture->humidite_sol;

        if ($minutes <= 10 && $chute >= 15) {
            $this->notificationService->notifierFuiteDetectee($parcelle->user, $parcelle);
        }
    }
}
