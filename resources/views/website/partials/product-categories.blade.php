@php
    $categories = [
        [
            'title' => 'Plastic shopping bags',
            'text' => 'Carry bags for retail and wholesale use.',
            'tone' => 'navy',
        ],
        [
            'title' => 'Printed bags',
            'text' => 'Bags with shop or product printing, discussed per order.',
            'tone' => 'emerald',
        ],
        [
            'title' => 'Customized bags',
            'text' => 'Sizes, handles, and finishes agreed against your requirement.',
            'tone' => 'sky',
        ],
        [
            'title' => 'Plastic packaging',
            'text' => 'Related packaging formats for business customers.',
            'tone' => 'navy',
        ],
        [
            'title' => 'Dana / granules',
            'text' => 'Plastic dana processed as part of our manufacturing flow.',
            'tone' => 'emerald',
        ],
    ];
@endphp
<div class="site-card-grid site-card-grid-products">
    @foreach ($categories as $category)
        <article class="site-card site-card-product">
            <div class="site-card-media site-card-media-tone site-card-media-tone-{{ $category['tone'] }}" aria-hidden="true">
                <span class="site-card-media-label">{{ $category['title'] }}</span>
            </div>
            <div class="site-card-body">
                <h3>{{ $category['title'] }}</h3>
                <p>{{ $category['text'] }}</p>
                <a href="{{ route('website.quote') }}" class="site-text-link">Request a quote</a>
            </div>
        </article>
    @endforeach
</div>
