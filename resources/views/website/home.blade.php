@extends('website.layout')

@section('title', 'Home')
@section('meta_description', 'New Suraj Plastic Industry manufactures plastic shopping bags, printed bags, and packaging for business customers. Request a quote for production.')

@section('content')
    <section class="site-hero" aria-labelledby="hero-title">
        <div class="site-container site-hero-grid">
            <div class="site-hero-copy">
                <p class="site-eyebrow">Plastic bag manufacturing factory</p>
                <h1 id="hero-title">{{ config('website.hero_heading') }}</h1>
                <p class="site-hero-lead">{{ config('website.hero_text') }}</p>
                <div class="site-hero-actions">
                    <a href="{{ route('website.products') }}" class="site-btn site-btn-lg">Explore products</a>
                    <a href="{{ route('website.quote') }}" class="site-btn site-btn-lg site-btn-outline">Request a Quote</a>
                </div>
            </div>
            <div class="site-hero-visual">
                <div class="site-hero-mosaic">
                    <figure class="site-hero-tile site-hero-tile-main">
                        <img src="{{ \App\Support\VersionedAsset::url('images/dash-factory-banner.jpg') }}" alt="Bag production floor at New Suraj Plastic Industry" width="640" height="480" fetchpriority="high" decoding="async">
                        <figcaption>Bag production floor</figcaption>
                    </figure>
                    <figure class="site-hero-tile">
                        <img src="{{ \App\Support\VersionedAsset::url('images/auth-plastic-manufacturing.jpg') }}" alt="Plastic film and manufacturing equipment" loading="lazy" width="320" height="240" decoding="async">
                        <figcaption>Film manufacturing</figcaption>
                    </figure>
                    <figure class="site-hero-tile site-hero-tile-accent">
                        <div class="site-hero-icon-panel">
                            @include('website.partials.icons.granules')
                            <span>Dana processing</span>
                        </div>
                    </figure>
                    <figure class="site-hero-tile site-hero-tile-accent">
                        <div class="site-hero-icon-panel">
                            @include('website.partials.icons.machinery')
                            <span>Bag machinery</span>
                        </div>
                    </figure>
                </div>
            </div>
        </div>
    </section>

    <section id="products" class="site-section site-section-alt">
        <div class="site-container">
            @include('website.partials.section-heading', [
                'eyebrow' => 'What we manufacture',
                'title' => 'Plastic bags and packaging',
                'lead' => 'An introduction to the bag types we produce for shops, distributors, and other businesses. Pricing and online ordering are not available on this site.',
            ])
            @include('website.partials.product-categories')
        </div>
    </section>

    <section class="site-section">
        <div class="site-container site-split">
            <div class="site-split-media">
                <img src="{{ \App\Support\VersionedAsset::url('images/dash-factory-banner.jpg') }}" alt="Interior of the plastic bag manufacturing floor" loading="lazy" width="720" height="480" decoding="async">
            </div>
            <div>
                @include('website.partials.section-heading', [
                    'eyebrow' => 'The factory',
                    'title' => 'New Suraj Plastic Industry',
                    'lead' => 'A manufacturing operation built around plastic bag production — from material preparation through finished bags.',
                ])
                <p class="site-prose">We work with businesses that need a reliable bag supply. Tell us the bag type, size, printing, and quantity, and we will follow up directly. This website does not sell bags online.</p>
                <a href="{{ route('website.about') }}" class="site-text-link">About the factory</a>
            </div>
        </div>
    </section>

    <section id="capabilities" class="site-section site-section-alt">
        <div class="site-container">
            @include('website.partials.section-heading', [
                'eyebrow' => 'Capabilities',
                'title' => 'How bags are made here',
                'lead' => 'The same production path used on the factory floor.',
                'centered' => true,
            ])
            <div class="site-steps">
                @foreach ([
                    ['Raw material intake', 'Plastic inputs are received and prepared for production.', 'truck', 'emerald'],
                    ['Dana processing', 'Material is processed into granules for extrusion lines.', 'layers', 'blue'],
                    ['Film and bag production', 'Extrusion, cutting, sealing, and handle work.', 'factory', 'indigo'],
                    ['Inspection', 'Finished bags are checked before they leave the factory.', 'search-check', 'green'],
                    ['Dispatch', 'Packed bags are prepared for the customer.', 'package', 'teal'],
                ] as $index => $step)
                    <article class="site-step site-step--{{ $step[3] }}">
                        <span class="site-step-badge">Step {{ $index + 1 }}</span>
                        <span class="site-step-icon site-step-icon--{{ $step[3] }}" aria-hidden="true">
                            @include('website.partials.site-icon', ['name' => $step[2]])
                        </span>
                        <h3>{{ $step[0] }}</h3>
                        <p>{{ $step[1] }}</p>
                    </article>
                @endforeach
            </div>
            <p class="site-section-cta"><a href="{{ route('website.manufacturing') }}" class="site-btn site-btn-outline">Manufacturing process</a></p>
        </div>
    </section>

    <section class="site-section">
        <div class="site-container">
            @include('website.partials.section-heading', [
                'eyebrow' => 'Enquiries',
                'title' => 'Why contact this factory',
                'lead' => 'Direct manufacturing enquiries — no marketplace, cart, or checkout.',
                'centered' => true,
            ])
            <div class="site-feature-grid">
                @foreach ([
                    ['Factory, not a shop', 'Products are made against enquiries. There is no online catalogue of prices or stock.', 'building', 'emerald'],
                    ['Bag types we discuss', 'Shopping bags, printed bags, customized sizes, and related packaging.', 'package', 'blue'],
                    ['Clear next step', 'Use Request a Quote with name, phone, bag type, and quantity.', 'clipboard', 'violet'],
                    ['Follow-up by the factory', 'Submitted enquiries are stored for staff to review in the MIS.', 'messages', 'teal'],
                ] as $feature)
                    @include('website.partials.feature-card', [
                        'title' => $feature[0],
                        'text' => $feature[1],
                        'icon' => $feature[2],
                        'accent' => $feature[3],
                    ])
                @endforeach
            </div>
        </div>
    </section>

    @php
        $homeContactService = app(\App\Support\Website\WebsiteContact::class);
        $homeContact = $homeContactService->details();
    @endphp
    @if ($homeContact !== [])
        <section class="site-section site-section-alt" aria-labelledby="home-contact-title">
            <div class="site-container site-narrow">
                <article class="site-info-card site-info-card--teal">
                <h2 id="home-contact-title" class="site-section-title">Factory contact</h2>
                @include('website.partials.contact-details', [
                    'contactService' => $homeContactService,
                    'contact' => $homeContact,
                    'showLabels' => true,
                    'listClass' => 'site-contact-list',
                ])
                </article>
            </div>
        </section>
    @endif

    @include('website.partials.quote-cta')
@endsection
