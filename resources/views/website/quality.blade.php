@extends('website.layout')

@section('title', 'Quality Control')

@section('content')
    <section class="site-page-hero">
        <div class="site-container">
            <p class="site-eyebrow">Quality Control</p>
            <h1>Built into every production run</h1>
            <p class="site-page-lead">Practical quality measures across material, production, and finished bags.</p>
        </div>
    </section>

    <section class="site-section">
        <div class="site-container site-feature-grid">
            @foreach ([
                ['Material quality', 'Inputs are reviewed so only suitable plastic proceeds to dana and extrusion lines.', asset('images/auth-plastic-manufacturing.jpg')],
                ['Production consistency', 'Line settings and routines aim for repeatable gauge, seal strength, and finish.', asset('images/dash-factory-banner.jpg')],
                ['Product inspection', 'Finished bags are checked before packing and handover to customers.', asset('images/dash-factory-banner.jpg')],
            ] as $pillar)
                <article class="site-card site-card-quality">
                    <div class="site-card-media" style="background-image: url('{{ $pillar[2] }}');"></div>
                    <div class="site-card-body">
                        <h2 class="site-h3">{{ $pillar[0] }}</h2>
                        <p>{{ $pillar[1] }}</p>
                    </div>
                </article>
            @endforeach
        </div>
    </section>

    @include('website.partials.quote-cta')
@endsection