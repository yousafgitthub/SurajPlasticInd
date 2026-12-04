<?php

namespace App\Http\Controllers\Website;

use App\Http\Controllers\Controller;

class WebsiteController extends Controller
{
    public function home()
    {
        return view('website.home');
    }

    public function about()
    {
        return view('website.about');
    }

    public function products()
    {
        return view('website.products');
    }

    public function manufacturing()
    {
        return view('website.manufacturing');
    }

    public function quality()
    {
        return view('website.quality');
    }

    public function gallery()
    {
        return view('website.gallery');
    }

    public function contact()
    {
        return view('website.contact');
    }
}