@php
    $categories = [
        [
            'title' => 'Plastic shopping bags',
            'text' => 'Carry bags for retail and wholesale use.',
            'accent' => 'emerald',
            'image' => 'images/dash-factory-banner.jpg',
            'image_alt' => 'Bag production floor at New Suraj Plastic Industry',
        ],
        [
            'title' => 'Printed bags',
            'text' => 'Bags with shop or product printing, discussed per order.',
            'accent' => 'violet',
            'image' => 'images/auth-plastic-manufacturing.jpg',
            'image_alt' => 'Plastic film manufacturing equipment used for printed bag production',
        ],
        [
            'title' => 'Customized bags',
            'text' => 'Sizes, handles, and finishes agreed against your requirement.',
            'accent' => 'violet',
            'icon' => 'sliders',
        ],
        [
            'title' => 'Plastic packaging',
            'text' => 'Related packaging formats for business customers.',
            'accent' => 'blue',
            'icon' => 'boxes',
        ],
        [
            'title' => 'Dana / granules',
            'text' => 'Plastic dana processed as part of our manufacturing flow.',
            'accent' => 'emerald',
            'icon' => 'layers',
        ],
    ];
@endphp
<div class="site-card-grid site-card-grid-products">
    @foreach ($categories as $category)
        <article class="site-card site-card-product site-card--accent-{{ $category['accent'] }}">
            @if (! empty($category['image']))
                <div class="site-card-media site-card-media-photo">
                    <img
                        src="{{ \App\Support\VersionedAsset::url($category['image']) }}"
                        alt="{{ $category['image_alt'] ?? $category['title'] }}"
                        loading="lazy"
                        width="640"
                        height="400"
                        decoding="async"
                    >
                </div>
            @else
                <div class="site-card-media site-card-media-icon site-card-media-accent-{{ $category['accent'] }}" aria-hidden="true">
                    @if (($category['icon'] ?? '') === 'layers')
                        @include('website.partials.icons.granules', ['class' => 'site-card-symbol site-card-symbol-granules'])
                    @else
                        @include('website.partials.site-icon', ['name' => $category['icon'] ?? 'package', 'class' => 'site-ui-icon site-card-symbol'])
                    @endif
                </div>
            @endif
            <div class="site-card-body">
                <h3>{{ $category['title'] }}</h3>
                <p>{{ $category['text'] }}</p>
                <a href="{{ route('website.quote') }}" class="site-card-link">Request a quote</a>
            </div>
        </article>
    @endforeach
</div>