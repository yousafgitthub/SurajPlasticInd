@extends('website.layout')

@section('title', 'Our Products')

@section('content')
    <section class="site-page-hero">
        <div class="site-container">
            <p class="site-eyebrow">Our Products</p>
            <h1>Plastic bags &amp; packaging</h1>
            <p class="site-page-lead">An introduction to what we manufacture. Pricing, stock levels, and online ordering are not available on this website — use Request a Quote for enquiries.</p>
        </div>
    </section>

    <section class="site-section">
        <div class="site-container">
            @include('website.partials.product-categories')
        </div>
    </section>

    <section class="site-section site-section-alt">
        <div class="site-container site-narrow">
            <h2 class="site-section-title">How to order</h2>
            <p class="site-prose">Tell us the bag type, dimensions, printing artwork (if any), and estimated quantity. We will confirm production feasibility and follow up directly — there is no shopping cart or checkout on this site.</p>
            <p class="site-section-cta"><a href="{{ route('website.quote') }}" class="site-btn site-btn-lg">Request a Quote</a></p>
        </div>
    </section>
@endsection