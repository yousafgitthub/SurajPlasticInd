@extends('website.layout')

@section('title', 'Manufacturing')

@section('content')
    <section class="site-page-hero">
        <div class="site-container">
            <p class="site-eyebrow">Manufacturing</p>
            <h1>From raw material to finished bags</h1>
            <p class="site-page-lead">How New Suraj Plastic Industry moves plastic material through production to completed packaging products.</p>
        </div>
    </section>

    <section class="site-section">
        <div class="site-container">
            <div class="site-timeline">
                @foreach ([
                    ['Raw material', 'Plastic inputs received and prepared for processing.', asset('images/auth-plastic-manufacturing.jpg'), '30% center'],
                    ['Plastic dana processing', 'Material converted to granules suitable for extrusion lines.', asset('images/dash-factory-banner.jpg'), 'center'],
                    ['Bag manufacturing', 'Film extrusion, printing, cutting, and sealing on production equipment.', asset('images/dash-factory-banner.jpg'), '60% center'],
                    ['Quality inspection', 'Checks on gauge, seal, and finish before dispatch.', asset('images/auth-plastic-manufacturing.jpg'), 'center top'],
                    ['Finished products', 'Packed shopping, printed, and custom bags for customers.', asset('images/dash-factory-banner.jpg'), 'right center'],
                ] as $index => $row)
                    <article class="site-timeline-item">
                        <div class="site-timeline-media" style="background-image: url('{{ $row[2] }}'); background-position: {{ $row[3] }};"></div>
                        <div class="site-timeline-body">
                            <span class="site-timeline-step">Step {{ $index + 1 }}</span>
                            <h2>{{ $row[0] }}</h2>
                            <p>{{ $row[1] }}</p>
                        </div>
                    </article>
                @endforeach
            </div>
        </div>
    </section>

    @include('website.partials.quote-cta')
@endsection