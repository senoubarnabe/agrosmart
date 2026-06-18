<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\CultureRequest;
use App\Http\Resources\CultureResource;
use App\Models\BesoinHydrique;
use App\Models\Culture;
use App\Models\Parcelle;
use App\Services\ApiResponseService;
use App\Services\ProgrammeArrosageService;
use Carbon\Carbon;
use Illuminate\Http\Request;

class CultureController extends Controller
{
    public function index(Request $request)
    {
        $cultures = Culture::with(['parcelle.lecturesCapteurs', 'parcelle.decisionsArrosage'])
            ->where('statut', 'active')
            ->whereHas('parcelle', fn ($query) => $query->where('user_id', $request->user()->id))
            ->latest()
            ->get()
            ->map(fn (Culture $culture) => $this->formatCultureForMobile($culture))
            ->values();

        return ApiResponseService::success('Cultures recuperees', [
            'cultures' => $cultures,
            'total_actives' => $cultures->count(),
            'parcelles_disponibles' => max(0, 5 - $cultures->count()),
        ]);
    }

    public function store(CultureRequest $request, ProgrammeArrosageService $programmeService)
    {
        $parcelle = $request->user()->parcelles()->findOrFail($request->parcelle_id);
        $data = $request->validated();
        $dateSemis = Carbon::createFromFormat('d/m/Y', $data['date_semis']);
        $semaineActuelle = max(1, intdiv($dateSemis->diffInDays(now()), 7) + 1);
        $besoinActuel = BesoinHydrique::where('type_culture', $data['type_culture'])
            ->where('semaine_debut', '<=', $semaineActuelle)
            ->where('semaine_fin', '>=', $semaineActuelle)
            ->first();

        $data['date_semis'] = $dateSemis->toDateString();
        $data['date_fin_prevue'] = $dateSemis
            ->addWeeks(CultureRequest::cycleWeeksFor($data['type_culture']))
            ->toDateString();
        $data['user_id'] = $request->user()->id;
        $data['superficie_m2'] = $data['superficie_m2'] ?? $parcelle->superficie_m2;
        $data['semaine_actuelle'] = $semaineActuelle;
        $data['stade_actuel'] = $besoinActuel?->stade;

        $activeCulture = $parcelle->cultures()->where('statut', 'active')->first();
        if ($activeCulture) {
            $message = $activeCulture->type_culture === $data['type_culture']
                ? "Cette parcelle contient déjà du {$activeCulture->type_culture} en cours de culture."
                : "Cette parcelle est déjà occupée par une autre culture active.";
            
            throw \Illuminate\Validation\ValidationException::withMessages([
                'parcelle_id' => [$message]
            ]);
        }

        $existingSameCulture = Culture::where('user_id', $request->user()->id)
            ->where('type_culture', $data['type_culture'])
            ->where('statut', 'active')
            ->first();

        if ($existingSameCulture) {
            throw \Illuminate\Validation\ValidationException::withMessages([
                'type_culture' => ["Vous avez déjà une culture de {$data['type_culture']} en cours sur une autre parcelle."]
            ]);
        }

        $culture = $parcelle->cultures()->create($data);
        $programme = $programmeService->generer($culture, $parcelle);

        return ApiResponseService::success('Culture enregistree', [
            'culture' => new CultureResource($culture),
            'programme' => $programme,
        ], 201);
    }

    public function show(Request $request, int $id, ProgrammeArrosageService $programmeService)
    {
        $culture = Culture::with(['parcelle.lecturesCapteurs', 'parcelle.decisionsArrosage', 'programmesArrosage'])
            ->whereHas('parcelle', fn ($q) => $q->where('user_id', $request->user()->id))
            ->findOrFail($id);

        if ($culture->programmesArrosage()->count() === 0 && $culture->parcelle) {
            $programmeService->generer($culture, $culture->parcelle);
            $culture->load('programmesArrosage');
        }

        return ApiResponseService::success('Culture recuperee', [
            ...$this->formatCultureForMobile($culture),
            'programme' => $culture->programmesArrosage()->orderBy('semaine_numero')->get(),
        ]);
    }

    public function programme(Request $request, int $id)
    {
        $culture = Culture::whereHas('parcelle', fn ($q) => $q->where('user_id', $request->user()->id))->findOrFail($id);

        return ApiResponseService::success('Programme recupere', $culture->programmesArrosage()->orderBy('semaine_numero')->get());
    }

    private function formatCultureForMobile(Culture $culture): array
    {
        $parcelle = $culture->parcelle;
        $lecture = $parcelle?->lecturesCapteurs()->latest('lu_le')->first();
        $decision = $parcelle?->decisionsArrosage()->where('culture_id', $culture->id)->latest()->first()
            ?: $parcelle?->decisionsArrosage()->latest()->first();

        $semaineActuelle = max(1, intdiv($culture->date_semis->diffInDays(now()), 7) + 1);
        $cycleSemaines = (int) (BesoinHydrique::where('type_culture', $culture->type_culture)->max('semaine_fin') ?: CultureRequest::cycleWeeksFor($culture->type_culture));
        $besoin = $culture->type_culture !== 'autre'
            ? BesoinHydrique::where('type_culture', $culture->type_culture)
                ->where('semaine_debut', '<=', $semaineActuelle)
                ->where('semaine_fin', '>=', $semaineActuelle)
                ->first()
            : null;

        $humidite = $lecture?->humidite_sol === null ? null : (float) $lecture->humidite_sol;
        $progression = min(100, max(0, (int) round(($semaineActuelle / max(1, $cycleSemaines)) * 100)));

        return [
            'id' => $culture->id,
            'parcelle_id' => $culture->parcelle_id,
            'parcelle_nom' => $parcelle?->nom_parcelle,
            'type_culture' => $culture->type_culture,
            'nom' => $this->cultureDisplayName($culture->type_culture),
            'nom_court' => $this->cultureShortName($culture->type_culture),
            'emoji' => $this->cultureEmoji($culture->type_culture),
            'stade' => $this->formatStage($besoin?->stade),
            'sante' => $this->healthLabel($humidite, $decision?->type_decision),
            'score_sante' => $this->healthScore($humidite, $decision?->type_decision),
            'alerte' => $this->hasWaterAlert($humidite, $decision?->type_decision),
            'semaine_actuelle' => min($semaineActuelle, $cycleSemaines),
            'cycle_semaines' => $cycleSemaines,
            'progression' => $progression,
            'prochain_arrosage' => $this->formatNextWatering($decision?->type_decision, $decision?->heure_programmee),
            'humidite_sol' => [
                'valeur' => $humidite,
                'texte' => $humidite === null ? 'En attente des sondes' : sprintf('%d%% (%s)', round($humidite), $this->humidityLabel($humidite)),
                'niveau' => $this->humidityLabel($humidite),
            ],
            'date_semis' => $culture->date_semis?->toDateString(),
            'date_fin_prevue' => $culture->date_fin_prevue?->toDateString(),
            'besoin_eau_l_m2_jour' => $besoin?->litres_par_m2_par_jour === null ? null : (float) $besoin->litres_par_m2_par_jour,
            'description_stade' => $besoin?->description_stade,
            'source_agronomique' => $besoin?->source_scientifique,
            'recolte' => $this->harvestForecast($culture, $parcelle, $progression),
            'programme_semaine' => $this->currentWeekProgram($culture),
            'calendrier_arrosage' => $this->wateringCalendar($culture, $decision),
        ];
    }

    private function cultureDisplayName(string $type): string
    {
        return match ($type) {
            'tomate' => 'Tomates',
            'piment' => 'Piment',
            'oignon' => 'Oignon',
            'laitue' => 'Laitue',
            'mais' => 'Maïs Doux',
            'carotte' => 'Carotte',
            default => 'Autre culture',
        };
    }

    private function cultureShortName(string $type): string
    {
        return match ($type) {
            'tomate' => 'Tomate',
            'mais' => 'Maïs',
            default => $this->cultureDisplayName($type),
        };
    }

    private function cultureEmoji(string $type): string
    {
        return match ($type) {
            'tomate' => '🍅',
            'piment' => '🌶️',
            'oignon' => '🧅',
            'laitue' => '🥬',
            'mais' => '🌽',
            'carotte' => '🥕',
            default => '🌱',
        };
    }

    private function formatStage(?string $stage): string
    {
        if (!$stage) {
            return 'Suivi';
        }

        return ucfirst(str_replace('_', ' ', $stage));
    }

    private function healthLabel(?float $humidite, ?string $decision): string
    {
        if ($decision === 'arrosage_urgent' || ($humidite !== null && $humidite < 25)) {
            return "Besoin d'eau";
        }

        if ($humidite !== null && $humidite < 35) {
            return 'À surveiller';
        }

        return 'Excellente santé';
    }

    private function hasWaterAlert(?float $humidite, ?string $decision): bool
    {
        return $decision === 'arrosage_urgent' || ($humidite !== null && $humidite < 35);
    }

    private function healthScore(?float $humidite, ?string $decision): int
    {
        if ($decision === 'arrosage_urgent') {
            return 45;
        }

        if ($humidite === null) {
            return 70;
        }

        if ($humidite >= 40 && $humidite <= 75) {
            return 98;
        }

        if ($humidite >= 25 && $humidite < 40) {
            return 72;
        }

        if ($humidite > 75) {
            return 82;
        }

        return 50;
    }

    private function humidityLabel(?float $humidite): string
    {
        if ($humidite === null) {
            return 'Inconnu';
        }

        if ($humidite < 25) {
            return 'Bas';
        }

        if ($humidite > 75) {
            return 'Élevé';
        }

        return 'Optimal';
    }

    private function formatNextWatering(?string $decision, mixed $heure): string
    {
        if ($decision === 'arrosage_urgent') {
            return 'Immédiat';
        }

        if (!$heure) {
            return "Aujourd'hui, 18:00";
        }

        return "Aujourd'hui, " . Carbon::parse((string) $heure)->format('H:i');
    }

    private function currentWeekProgram(Culture $culture): ?array
    {
        $semaine = max(1, intdiv($culture->date_semis->diffInDays(now()), 7) + 1);
        $programme = $culture->programmesArrosage()
            ->where('semaine_numero', $semaine)
            ->first();

        if (! $programme) {
            return null;
        }

        return [
            'id' => $programme->id,
            'semaine_numero' => $programme->semaine_numero,
            'stade' => $this->formatStage($programme->stade),
            'volume_journalier_litres' => (float) $programme->volume_journalier_litres,
            'frequence_par_jour' => (int) $programme->frequence_par_jour,
            'date_debut_semaine' => $programme->date_debut_semaine?->toDateString(),
            'date_fin_semaine' => $programme->date_fin_semaine?->toDateString(),
            'recalcule_apres_pluie' => (bool) $programme->recalcule_apres_pluie,
        ];
    }

    private function wateringCalendar(Culture $culture, mixed $decision): array
    {
        $programmes = $culture->programmesArrosage()
            ->whereDate('date_fin_semaine', '>=', today())
            ->orderBy('semaine_numero')
            ->limit(2)
            ->get();

        $calendar = [];

        foreach ($programmes as $programme) {
            $start = Carbon::parse($programme->date_debut_semaine);
            if ($start->lessThan(today())) {
                $start = today();
            }
            $end = Carbon::parse($programme->date_fin_semaine);
            $frequence = max(1, (int) $programme->frequence_par_jour);
            $times = $frequence >= 2 ? ['06:00', '18:00'] : ['18:00'];
            $volumeSession = round((float) $programme->volume_journalier_litres / $frequence, 2);

            for ($date = $start->copy(); $date->lessThanOrEqualTo($end) && count($calendar) < 10; $date->addDay()) {
                foreach ($times as $time) {
                    $calendar[] = [
                        'date' => $date->toDateString(),
                        'jour' => $this->dayLabel($date),
                        'heure' => $time,
                        'type' => 'arrosage',
                        'titre' => 'Arrosage automatique',
                        'description' => sprintf('%s · %s L', $this->formatStage($programme->stade), number_format($volumeSession, 0, ',', ' ')),
                        'volume_litres' => $volumeSession,
                        'stade' => $this->formatStage($programme->stade),
                        'source' => $programme->recalcule_apres_pluie ? 'Programme recalculé après pluie' : 'Base agronomique',
                    ];

                    if (count($calendar) >= 10) {
                        break;
                    }
                }
            }
        }

        if ($decision && $decision->type_decision === 'arrosage_urgent') {
            array_unshift($calendar, [
                'date' => today()->toDateString(),
                'jour' => "Aujourd'hui",
                'heure' => now()->format('H:i'),
                'type' => 'urgent',
                'titre' => 'Arrosage urgent',
                'description' => $decision->raison,
                'volume_litres' => (float) $decision->volume_litres,
                'stade' => null,
                'source' => 'Moteur de décision',
            ]);
        }

        return array_slice($calendar, 0, 10);
    }

    private function harvestForecast(Culture $culture, ?Parcelle $parcelle, int $progression): array
    {
        $endDate = $culture->date_fin_prevue ?: $culture->date_semis->copy()->addWeeks(CultureRequest::cycleWeeksFor($culture->type_culture));
        $daysRemaining = max(0, today()->diffInDays($endDate, false));
        $yieldPerM2 = $this->yieldReference($culture->type_culture);
        $surface = $parcelle ? (float) $parcelle->superficie_m2 : 0;
        $expectedKg = round($yieldPerM2 * $surface, 1);

        return [
            'date_estimee' => $endDate->toDateString(),
            'jours_restants' => $daysRemaining,
            'progression' => $progression,
            'rendement_estime_kg' => $expectedKg,
            'rendement_estime_tonnes' => round($expectedKg / 1000, 2),
            'rendement_kg_m2' => $yieldPerM2,
            'source' => 'Cycle cultural et rendement indicatif par culture',
            'conseils' => $this->harvestAdvice($culture->type_culture, $daysRemaining),
        ];
    }

    private function yieldReference(string $type): float
    {
        return match ($type) {
            'tomate' => 3.5,
            'piment' => 1.2,
            'oignon' => 2.5,
            'laitue' => 2.0,
            'mais' => 0.8,
            'carotte' => 2.8,
            default => 1.5,
        };
    }

    private function harvestAdvice(string $type, int $daysRemaining): array
    {
        $phase = $daysRemaining <= 14 ? 'phase finale' : 'croissance';

        return [
            [
                'titre' => $phase === 'phase finale' ? "Surveiller la maturité" : "Continuer le suivi",
                'texte' => $phase === 'phase finale'
                    ? "La récolte approche. Observez la couleur et la fermeté avant de cueillir."
                    : "La culture poursuit son cycle. Gardez l'arrosage régulier selon le programme.",
            ],
            [
                'titre' => "Arrosage adapté",
                'texte' => match ($type) {
                    'tomate' => "Gardez une humidité régulière pour éviter l'éclatement des fruits.",
                    'oignon' => "Réduisez progressivement l'eau en fin de cycle pour favoriser la conservation.",
                    'laitue' => "Évitez les fortes chaleurs et arrosez de préférence tôt le matin.",
                    default => "Suivez le programme calculé avec la base agronomique.",
                },
            ],
        ];
    }

    private function dayLabel(Carbon $date): string
    {
        if ($date->isToday()) {
            return "Aujourd'hui";
        }

        if ($date->isTomorrow()) {
            return 'Demain';
        }

        return ucfirst($date->translatedFormat('l d M'));
    }
}
