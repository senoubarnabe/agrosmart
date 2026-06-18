<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Alerte;
use App\Services\ApiResponseService;
use Illuminate\Http\Request;

class AlerteController extends Controller
{
    public function index(Request $request)
    {
        return ApiResponseService::success('Alertes recuperees', Alerte::where('user_id', $request->user()->id)->latest()->paginate(30));
    }

    public function marquerLue(Request $request, int $id)
    {
        Alerte::where('user_id', $request->user()->id)->findOrFail($id)->update(['lue' => true]);

        return ApiResponseService::success('Alerte marquee comme lue');
    }
}
