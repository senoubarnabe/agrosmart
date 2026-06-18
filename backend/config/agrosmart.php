<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Capacite du reservoir (litres)
    |--------------------------------------------------------------------------
    |
    | Utilisee pour estimer le niveau affiche sur le dashboard lorsqu'aucun
    | capteur de reservoir n'est branche sur l'ESP32.
    |
    */

    'reservoir_capacite_litres' => (int) env('RESERVOIR_CAPACITE_LITRES', 1000),

    /*
    |--------------------------------------------------------------------------
    | Seuil d'alerte reservoir bas (%)
    |--------------------------------------------------------------------------
    */

    'reservoir_seuil_alerte_pct' => (float) env('RESERVOIR_SEUIL_ALERTE_PCT', 15),

];
