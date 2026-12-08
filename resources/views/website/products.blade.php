@extends('website.layout')

@section('title', 'Products')
@section('meta_description', 'Plastic shopping bags, printed bags, customized bags, and packaging manufactured by New Suraj Plastic Industry. Request a quote for production.')

@section('content')
    <section class="site-page-hero">
        <div class="site-container">
            <p class="site-eyebrow">Products</p>
            <h1>Plastic bags &amp; packaging</h1>
            <p class="site-page-lead">An introduction to what we manufacture. Pricing, stock levels, and online ordering are not available — use Request a Quote.</p>
        </div>
    </section>

    <section class="site-section">
        <div class="site-container">
            @include('website.partials.product-categories')
        </div>
    </section>

    <section class="site-section site-section-alt">
        <div class="site-container site-narrow">
            <h2 class="site-section-title">How to enquire</h2>
            <p class="site-prose">Tell us the bag type, size, printing (if any), and estimated quantity. We review the request and follow up. There is no shopping cart on this website.</p>
            <p class="site-section-cta"><a href="{{ route('website.quote') }}" class="site-btn site-btn-lg">Request a Quote</a></p>
        </div>
    </section>
@endsection
