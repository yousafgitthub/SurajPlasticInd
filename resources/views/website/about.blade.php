@extends('website.layout')

@section('title', 'About')
@section('meta_description', 'New Suraj Plastic Industry is a plastic bag manufacturing factory serving business customers with shopping, printed, and customized bags.')

@section('content')
    <section class="site-page-hero">
        <div class="site-container">
            <p class="site-eyebrow">About</p>
            <h1>New Suraj Plastic Industry</h1>
            <p class="site-page-lead">A plastic bag manufacturing factory serving business customers.</p>
        </div>
    </section>

    <section class="site-section">
        <div class="site-container site-split">
            <div>
                <h2 class="site-section-title">Introduction</h2>
                <p class="site-prose">New Suraj Plastic Industry manufactures plastic shopping bags, printed bags, customized packaging, and related plastic products for commercial use. This site introduces the factory and collects enquiries. It is not an online shop.</p>
                <p class="site-prose">Production covers material preparation, dana processing, extrusion, and bag finishing so delivered products can match the specification discussed with the customer.</p>
            </div>
            <div class="site-split-media">
                <img src="{{ \App\Support\VersionedAsset::url('images/dash-factory-banner.jpg') }}" alt="Bag production floor at New Suraj Plastic Industry" loading="lazy" width="720" height="480" decoding="async">
            </div>
        </div>
    </section>

    <section class="site-section site-section-alt">
        <div class="site-container">
            @include('website.partials.section-heading', [
                'title' => 'Factory focus',
                'lead' => 'Work is organized around bag manufacturing rather than retail sales.',
                'centered' => true,
            ])
            <div class="site-feature-grid">
                @foreach ([
                    ['Manufacturing', 'Production lines for plastic film, sealing, and bag assembly.', 'factory', 'emerald'],
                    ['Material flow', 'Plastic inputs processed through sorting, dana, and extrusion.', 'layers', 'blue'],
                    ['Finished bags', 'Packed bags prepared for business customers.', 'package', 'green'],
                ] as $item)
                    @include('website.partials.feature-card', [
                        'title' => $item[0],
                        'text' => $item[1],
                        'icon' => $item[2],
                        'accent' => $item[3],
                    ])
                @endforeach
            </div>
        </div>
    </section>

    @include('website.partials.quote-cta')
@endsection
