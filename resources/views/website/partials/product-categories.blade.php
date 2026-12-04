@php
    $categories = [
        [
            'title' => 'Plastic Shopping Bags',
            'text' => 'Durable carry bags for retail and wholesale distribution.',
            'image' => asset('images/dash-factory-banner.jpg'),
            'position' => 'center',
        ],
        [
            'title' => 'Printed Bags',
            'text' => 'Brand printing for shops, events, and product packaging.',
            'image' => asset('images/auth-plastic-manufacturing.jpg'),
            'position' => 'center top',
        ],
        [
            'title' => 'Customized Bags',
            'text' => 'Sizes, gauges, and handles tailored to your specification.',
            'image' => asset('images/dash-factory-banner.jpg'),
            'position' => 'right center',
        ],
        [
            'title' => 'Plastic Packaging',
            'text' => 'Film rolls and packaging formats for production lines.',
            'image' => asset('images/auth-plastic-manufacturing.jpg'),
            'position' => 'left center',
        ],
        [
            'title' => 'Dana / Granules',
            'text' => 'Plastic raw material processing aligned with our production flow.',
            'image' => asset('images/dash-factory-banner.jpg'),
            'position' => 'bottom',
        ],
    ];
@endphp
<div class="site-card-grid site-card-grid-products">
    @foreach ($categories as $category)
        <article class="site-card site-card-product">
            <div class="site-card-media" style="background-image: url('{{ $category['image'] }}'); background-position: {{ $category['position'] }};"></div>
            <div class="site-card-body">
                <h3>{{ $category['title'] }}</h3>
                <p>{{ $category['text'] }}</p>
                <a href="{{ route('website.quote') }}" class="site-text-link">Discuss requirements</a>
            </div>
        </article>
    @endforeach
</div>