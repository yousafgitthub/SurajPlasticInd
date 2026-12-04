@extends('website.layout')

@section('title', 'About Us')

@section('content')
    <section class="site-page-hero">
        <div class="site-container">
            <p class="site-eyebrow">About Us</p>
            <h1>New Suraj Plastic Industry</h1>
            <p class="site-page-lead">A plastic bag manufacturing factory serving business customers with quality packaging products.</p>
        </div>
    </section>

    <section class="site-section">
        <div class="site-container site-split">
            <div>
                <h2 class="site-section-title">Introduction</h2>
                <p class="site-prose">New Suraj Plastic Industry manufactures plastic shopping bags, printed bags, customized packaging, and related plastic products for commercial use. Our work centers on production capability — not online retail.</p>
                <p class="site-prose">We coordinate material preparation, dana processing, extrusion, and bag finishing so customers receive products that match discussed specifications.</p>
            </div>
            <div class="site-split-media">
                <img src="{{ asset('images/dash-factory-banner.jpg') }}" alt="Factory overview" loading="lazy" width="720" height="540">
            </div>
        </div>
    </section>

    <section class="site-section site-section-alt">
        <div class="site-container">
            @include('website.partials.section-heading', [
                'title' => 'Factory overview',
                'lead' => 'Equipment and workflows oriented around continuous bag manufacturing and packaging output.',
                'centered' => true,
            ])
            <div class="site-feature-grid">
                @foreach ([
                    ['Manufacturing focus', 'Production lines dedicated to plastic film, sealing, and bag assembly.'],
                    ['Material flow', 'Plastic inputs processed through sorting, dana, and extrusion stages.'],
                    ['Finished goods', 'Bags packed for delivery to business customers.'],
                ] as $item)
                    <article class="site-feature">
                        <h3>{{ $item[0] }}</h3>
                        <p>{{ $item[1] }}</p>
                    </article>
                @endforeach
            </div>
        </div>
    </section>

    <section class="site-section">
        <div class="site-container site-narrow">
            <h2 class="site-section-title">Commitment to quality</h2>
            <p class="site-prose">We treat quality as a production responsibility: reviewing materials, maintaining consistent runs, and inspecting finished bags before they are released. For details on our checkpoints, see the Quality Control page.</p>
            <p class="site-section-cta"><a href="{{ route('website.quality') }}" class="site-btn">Quality Control</a></p>
        </div>
    </section>

    @include('website.partials.quote-cta')
@endsection