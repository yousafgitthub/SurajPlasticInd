@extends('website.layout')

@section('title', 'Manufacturing')
@section('meta_description', 'How New Suraj Plastic Industry turns plastic material into finished bags: intake, dana processing, film and bag production, and inspection.')

@section('content')
    <section class="site-page-hero">
        <div class="site-container">
            <p class="site-eyebrow">Manufacturing</p>
            <h1>From raw material to finished bags</h1>
            <p class="site-page-lead">The production path used at New Suraj Plastic Industry.</p>
        </div>
    </section>

    <section class="site-section">
        <div class="site-container">
            <div class="site-timeline">
                @foreach ([
                    ['Raw material', 'Plastic inputs are received and prepared for processing.', 'photo', asset('images/auth-plastic-manufacturing.jpg'), 'Plastic film manufacturing equipment'],
                    ['Dana processing', 'Material is converted to granules for extrusion lines.', 'icon', null, null],
                    ['Bag manufacturing', 'Film extrusion, cutting, sealing, and related bag operations.', 'photo', asset('images/dash-factory-banner.jpg'), 'Bag production floor at New Suraj Plastic Industry'],
                    ['Inspection', 'Finished bags are checked before they are packed for the customer.', 'icon', null, null],
                    ['Finished products', 'Shopping, printed, and custom bags packed for dispatch.', 'icon', null, null],
                ] as $index => $row)
                    <article class="site-timeline-item">
                        @if ($row[2] === 'photo')
                            <div class="site-timeline-media">
                                <img src="{{ $row[3] }}" alt="{{ $row[4] }}" loading="lazy" width="560" height="320">
                            </div>
                        @else
                            <div class="site-timeline-media site-timeline-media-tone" aria-hidden="true"></div>
                        @endif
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
