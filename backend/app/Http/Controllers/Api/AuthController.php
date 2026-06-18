<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\AuthLoginRequest;
use App\Http\Requests\AuthRegisterRequest;
use App\Models\User;
use App\Services\ApiResponseService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    /**
     * Inscrit un maraicher et retourne un token Sanctum.
     */
    public function register(AuthRegisterRequest $request)
    {
        $data = $request->validated();
        $data['langue'] = $data['langue'] ?? 'fr';
        $data['source_donnees'] = $data['source_donnees'] ?? 'simulation';
        $data['mot_de_passe'] = Hash::make($data['password']);
        $data['password'] = $data['mot_de_passe'];

        $user = User::create($data);
        $token = $user->createToken('react-native')->plainTextToken;

        return ApiResponseService::success('Compte cree avec succes', compact('user', 'token'), 201);
    }

    /**
     * Connecte un utilisateur par telephone et mot de passe.
     */
    public function login(AuthLoginRequest $request)
    {
        $user = User::where('telephone', $request->telephone)->first();

        if (! $user || ! Hash::check($request->password, $user->password)) {
            return ApiResponseService::error('Telephone ou mot de passe incorrect', null, 401);
        }

        if ($request->filled('fcm_token')) {
            $user->update(['fcm_token' => $request->fcm_token]);
        }

        $token = $user->createToken('react-native')->plainTextToken;

        return ApiResponseService::success('Connexion reussie', compact('user', 'token'));
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()?->delete();

        return ApiResponseService::success('Deconnexion reussie');
    }
}
