<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\PompeArreterRequest;
use App\Http\Requests\PompeDemarrerRequest;
use App\Services\ApiResponseService;
use App\Services\PompeService;
use Illuminate\Http\Request;

class PompeController extends Controller
{
    public function demarrer(PompeDemarrerRequest $request, PompeService $pompeService)
    {
        $pompeService->demarrer(
            $request->parcelle_id,
            $request->duree_minutes,
            (float) ($request->volume_litres ?? $request->duree_minutes * 20),
            'manuel',
        );

        return ApiResponseService::success('Arrosage démarré');
    }

    public function arreter(PompeArreterRequest $request, PompeService $pompeService)
    {
        $pompeService->arreter($request->parcelle_id);

        return ApiResponseService::success('Arrosage arrêté');
    }

    public function statut(Request $request, int $parcelle_id, PompeService $pompeService)
    {
        $request->user()->parcelles()->findOrFail($parcelle_id);

        return ApiResponseService::success('Statut pompe recupere', ['active' => $pompeService->estActive($parcelle_id)]);
    }
}
