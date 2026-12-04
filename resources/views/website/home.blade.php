@extends('website.layout')

@section('title', 'Home')

@section('content')
    <section class="site-hero" aria-labelledby="hero-title">
        <div class="site-container site-hero-grid">
            <div class="site-hero-copy">
                <p class="site-eyebrow">{{ config('website.tagline') }}</p>
                <h1 id="hero-title">{{ config('website.hero_heading') }}</h1>
                <p class="site-hero-lead">{{ config('website.hero_text') }}</p>
                <div class="site-hero-actions">
                    <a href="{{ route('website.products') }}" class="site-btn site-btn-lg">Explore Our Products</a>
                    <a href="{{ route('website.quote') }}" class="site-btn site-btn-lg site-btn-outline">Request a Quote</a>
                </div>
            </div>
            <div class="site-hero-visual" aria-hidden="true">
                <div class="site-hero-mosaic">
                    <figure class="site-hero-tile site-hero-tile-main">
                        <img src="{{ asset('images/dash-factory-banner.jpg') }}" alt="" loading="eager" width="640" height="480">
                        <figcaption>Bag production floor</figcaption>
                    </figure>
                    <figure class="site-hero-tile">
                        <img src="{{ asset('images/auth-plastic-manufacturing.jpg') }}" alt="" loading="lazy" width="320" height="240">
                        <figcaption>Extrusion &amp; film</figcaption>
                    </figure>
                    <figure class="site-hero-tile">
                        <img src="{{ asset('images/auth-plastic-manufacturing.jpg') }}" alt="" loading="lazy" width="320" height="240" style="object-position: 70% center;">
                        <figcaption>Finished packaging</figcaption>
                    </figure>
                    <figure class="site-hero-tile site-hero-tile-accent">
                        <div class="site-hero-icon-panel">
                            @include('website.partials.icons.granules')
                            <span>Plastic dana &amp; granules</span>
                        </div>
                    </figure>
                    <figure class="site-hero-tile site-hero-tile-accent">
                        <div class="site-hero-icon-panel">
                            @include('website.partials.icons.machinery')
                            <span>Bag manufacturing machinery</span>
                        </div>
                    </figure>
                </div>
            </div>
        </div>
    </section>

    <section id="products" class="site-section site-section-alt">
        <div class="site-container">
            @include('website.partials.section-heading', [
                'eyebrow' => 'What we make',
                'title' => 'Product categories',
                'lead' => 'We manufacture plastic bags and related packaging for business customers — presented here for introduction, not for online purchase.',
            ])
            @include('website.partials.product-categories')
        </div>
    </section>

    <section class="site-section">
        <div class="site-container site-split">
            <div class="site-split-media">
                <img src="{{ asset('images/dash-factory-banner.jpg') }}" alt="Interior view of plastic bag manufacturing" loading="lazy" width="720" height="540">
            </div>
            <div>
                @include('website.partials.section-heading', [
                    'eyebrow' => 'Our factory',
                    'title' => 'New Suraj Plastic Industry',
                    'lead' => 'A manufacturing-focused operation built around plastic bag production, from raw material through finished carry and packaging bags.',
                ])
                <p class="site-prose">We work with shops, distributors, and businesses that need reliable bag supply with consistent quality. Our team coordinates production, material usage, and inspection so delivered products match agreed specifications.</p>
                <a href="{{ route('website.about') }}" class="site-text-link">Learn more about us</a>
            </div>
        </div>
    </section>

    <section id="capabilities" class="site-section site-section-alt">
        <div class="site-container">
            @include('website.partials.section-heading', [
                'eyebrow' => 'Capabilities',
                'title' => 'Manufacturing capabilities',
                'lead' => 'Integrated steps from plastic material to finished bags, with quality checks throughout.',
                'centered' => true,
            ])
            <div class="site-steps">
                @foreach ([
                    ['Raw material intake', 'Sorting and preparing plastic inputs for production.'],
                    ['Dana processing', 'Granules prepared for extrusion and bag lines.'],
                    ['Film & bag production', 'Extrusion, cutting, sealing, and handle operations.'],
                    ['Quality inspection', 'Checks before dispatch to customers.'],
                    ['Finished products', 'Packed bags ready for your business.'],
                ] as $step)
                    <article class="site-step">
                        <h3>{{ $step[0] }}</h3>
                        <p>{{ $step[1] }}</p>
                    </article>
                @endforeach
            </div>
            <p class="site-section-cta"><a href="{{ route('website.manufacturing') }}" class="site-btn site-btn-outline">View manufacturing process</a></p>
        </div>
    </section>

    <section class="site-section">
        <div class="site-container">
            @include('website.partials.section-heading', [
                'eyebrow' => 'Why work with us',
                'title' => 'Why Choose Us',
                'lead' => 'Focused on production discipline and packaging that fits your business — without retail gimmicks or anonymous templates.',
                'centered' => true,
            ])
            <div class="site-feature-grid">
                @foreach ([
                    ['Manufacturing first', 'We are a factory, not a marketplace. Products are made to order and enquiry.'],
                    ['Consistent quality', 'Material checks and production routines designed for repeatable results.'],
                    ['Flexible specifications', 'Shopping, printed, and customized bag formats discussed per requirement.'],
                    ['Direct communication', 'Request a quote or contact us — no customer accounts required on this site.'],
                ] as $feature)
                    <article class="site-feature">
                        <h3>{{ $feature[0] }}</h3>
                        <p>{{ $feature[1] }}</p>
                    </article>
                @endforeach
            </div>
        </div>
    </section>

    <section class="site-section site-section-alt">
        <div class="site-container site-split site-split-reverse">
            <div class="site-split-media">
                <img src="{{ asset('images/auth-plastic-manufacturing.jpg') }}" alt="Quality inspection during plastic bag production" loading="lazy" width="720" height="540">
            </div>
            <div>
                @include('website.partials.section-heading', [
                    'eyebrow' => 'Commitment',
                    'title' => 'Quality commitment',
                    'lead' => 'Quality is embedded in how we handle material, run lines, and release finished bags.',
                ])
                <ul class="site-checklist">
                    <li>Material quality reviewed before it enters production.</li>
                    <li>Production consistency monitored across runs.</li>
                    <li>Product inspection before finished bags leave the factory.</li>
                </ul>
                <a href="{{ route('website.quality') }}" class="site-text-link">Quality control details</a>
            </div>
        </div>
    </section>

    @include('website.partials.quote-cta')
@endsection