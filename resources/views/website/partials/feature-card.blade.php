@php
    $title = $title ?? '';
    $text = $text ?? '';
    $accent = $accent ?? 'slate';
    $icon = $icon ?? 'package';
    $headingTag = $headingTag ?? 'h3';
@endphp
<article class="site-feature site-feature--{{ $accent }}">
    <span class="site-feature-icon site-feature-icon--{{ $accent }}">
        @include('website.partials.site-icon', ['name' => $icon])
    </span>
    <{{ $headingTag }}>{{ $title }}</{{ $headingTag }}>
    <p>{{ $text }}</p>
</article>