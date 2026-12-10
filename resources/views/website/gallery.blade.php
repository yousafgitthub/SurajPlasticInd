@extends('website.layout')

@section('title', 'Gallery')
@section('meta_description', 'Photographs from New Suraj Plastic Industry showing bag production and film manufacturing.')

@section('content')
    <section class="site-page-hero">
        <div class="site-container">
            <p class="site-eyebrow">Gallery</p>
            <h1>Factory photographs</h1>
            <p class="site-page-lead">These are the factory photographs currently available on this site. Additional product and floor photos can be added when they are supplied.</p>
        </div>
    </section>

    <section class="site-section">
        <div class="site-container">
            <div class="site-gallery-grid site-gallery-grid-real">
                <figure class="site-gallery-item site-gallery-item--emerald">
                    <div class="site-gallery-media">
                        <img src="{{ \App\Support\VersionedAsset::url('images/dash-factory-banner.jpg') }}" alt="Bag production floor at New Suraj Plastic Industry" width="800" height="520" loading="lazy" decoding="async">
                    </div>
                    <figcaption class="site-gallery-caption">
                        <strong>Bag production floor</strong>
                        <span>Manufacturing hall used for plastic bag production.</span>
                    </figcaption>
                </figure>
                <figure class="site-gallery-item site-gallery-item--blue">
                    <div class="site-gallery-media">
                        <img src="{{ \App\Support\VersionedAsset::url('images/auth-plastic-manufacturing.jpg') }}" alt="Plastic film manufacturing equipment" width="800" height="520" loading="lazy" decoding="async">
                    </div>
                    <figcaption class="site-gallery-caption">
                        <strong>Film manufacturing</strong>
                        <span>Equipment used in plastic film and bag production.</span>
                    </figcaption>
                </figure>
            </div>
        </div>
    </section>
@endsection
