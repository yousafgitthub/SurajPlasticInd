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
                    ['Raw material', 'Plastic inputs are received and prepared for processing.', 'photo', \App\Support\VersionedAsset::url('images/auth-plastic-manufacturing.jpg'), 'Plastic film manufacturing equipment', 'emerald'],
                    ['Dana processing', 'Material is converted to granules for extrusion lines.', 'icon', null, null, 'blue', 'layers'],
                    ['Bag manufacturing', 'Film extrusion, cutting, sealing, and related bag operations.', 'photo', \App\Support\VersionedAsset::url('images/dash-factory-banner.jpg'), 'Bag production floor at New Suraj Plastic Industry', 'indigo'],
                    ['Inspection', 'Finished bags are checked before they are packed for the customer.', 'icon', null, null, 'green', 'search-check'],
                    ['Finished products', 'Shopping, printed, and custom bags packed for dispatch.', 'icon', null, null, 'teal', 'package'],
                ] as $index => $row)
                    <article class="site-timeline-item site-timeline-item--{{ $row[5] }}">
                        @if ($row[2] === 'photo')
                            <div class="site-timeline-media site-timeline-media-photo">
                                <img src="{{ $row[3] }}" alt="{{ $row[4] }}" loading="lazy" width="560" height="320" decoding="async">
                            </div>
                        @else
                            <div class="site-timeline-media site-timeline-media-icon site-timeline-media-accent-{{ $row[5] }}" aria-hidden="true">
                                @include('website.partials.site-icon', ['name' => $row[6] ?? 'factory', 'class' => 'site-ui-icon site-timeline-symbol'])
                            </div>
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
