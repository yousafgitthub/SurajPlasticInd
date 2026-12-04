@extends('website.layout')

@section('title', 'Gallery')

@section('content')
    <section class="site-page-hero">
        <div class="site-container">
            <p class="site-eyebrow">Gallery</p>
            <h1>Factory &amp; products</h1>
            <p class="site-page-lead">Machinery, manufacturing, and finished plastic bag products from our operations.</p>
        </div>
    </section>

    <section class="site-section">
        <div class="site-container">
            <div class="site-gallery-grid">
                @foreach ([
                    ['Factory machinery', 'Bag production equipment on the floor.', asset('images/dash-factory-banner.jpg'), 'center'],
                    ['Manufacturing process', 'Film extrusion and line work.', asset('images/auth-plastic-manufacturing.jpg'), 'center'],
                    ['Finished bags', 'Packaged carry and shop bags.', asset('images/dash-factory-banner.jpg'), '70% center'],
                    ['Product photography', 'Printed and customized bag formats.', asset('images/auth-plastic-manufacturing.jpg'), '40% center'],
                    ['Material & granules', 'Plastic dana stage before extrusion.', asset('images/dash-factory-banner.jpg'), 'bottom'],
                    ['Production detail', 'Operators at manufacturing lines.', asset('images/auth-plastic-manufacturing.jpg'), 'center top'],
                ] as $item)
                    <figure class="site-gallery-item">
                        <div class="site-gallery-media" style="background-image: url('{{ $item[2] }}'); background-position: {{ $item[3] }};"></div>
                        <figcaption>
                            <strong>{{ $item[0] }}</strong>
                            <span>{{ $item[1] }}</span>
                        </figcaption>
                    </figure>
                @endforeach
            </div>
        </div>
    </section>
@endsection