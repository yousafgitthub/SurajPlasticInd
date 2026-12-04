<header @class(['site-section-head', 'site-section-head-center' => ! empty($centered ?? false)])>
    @if (! empty($eyebrow ?? null))
        <p class="site-eyebrow">{{ $eyebrow }}</p>
    @endif
    <h2 class="site-section-title">{{ $title }}</h2>
    @if (! empty($lead ?? null))
        <p class="site-section-lead">{{ $lead }}</p>
    @endif
</header>