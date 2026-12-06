<?php

namespace App\Models\Mis;

use Illuminate\Database\Eloquent\Model;

class AppSetting extends Model
{
    protected $table = 'mis_app_settings';

    protected $fillable = ['setting_key', 'setting_value'];
}
