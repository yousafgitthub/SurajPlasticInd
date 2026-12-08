@extends('website.layout')

@section('title', 'Quality')
@section('meta_description', 'How New Suraj Plastic Industry reviews material, production, and finished bags before dispatch.')

@section('content')
    <section class="site-page-hero">
        <div class="site-container">
            <p class="site-eyebrow">Quality</p>
            <h1>Checks during production</h1>
            <p class="site-page-lead">Practical factory checks across material, production, and finished bags. This page does not claim third-party certification.</p>
        </div>
    </section>

    <section class="site-section">
        <div class="site-container site-feature-grid">
            @foreach ([
                ['Material', 'Inputs are reviewed so unsuitable plastic is not sent into production.', 'shield', 'emerald'],
                ['Production', 'Line work is monitored so bag runs stay consistent with the agreed specification.', 'cog', 'blue'],
                ['Finished bags', 'Bags are checked before packing and handover.', 'search-check', 'green'],
            ] as $pillar)
                @include('website.partials.feature-card', [
                    'title' => $pillar[0],
                    'text' => $pillar[1],
                    'icon' => $pillar[2],
                    'accent' => $pillar[3],
                    'headingTag' => 'h2',
                ])
            @endforeach
        </div>
    </section>

    @include('website.partials.quote-cta')
@endsection
