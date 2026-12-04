@php
    $siteName = config('website.name');
    $tagline = config('website.tagline');
    $contact = array_filter(config('website.contact', []), fn ($value) => filled($value));
    $fullTitle = View::hasSection('title') ? trim(View::yieldContent('title')).' · '.$siteName : $siteName;
    $nav = [
        ['label' => 'Home', 'route' => 'website.home'],
        ['label' => 'About Us', 'route' => 'website.about'],
        ['label' => 'Our Products', 'route' => 'website.products'],
        ['label' => 'Manufacturing', 'route' => 'website.manufacturing'],
        ['label' => 'Quality Control', 'route' => 'website.quality'],
        ['label' => 'Gallery', 'route' => 'website.gallery'],
        ['label' => 'Contact Us', 'route' => 'website.contact'],
    ];
@endphp
<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="description" content="@yield('meta_description', $tagline.' — '.$siteName.' manufactures plastic bags and packaging for businesses.')">
    <title>{{ $fullTitle }}</title>
    <link rel="preconnect" href="https://fonts.bunny.net">
    <link href="https://fonts.bunny.net/css?family=plus-jakarta-sans:400,500,600,700,800" rel="stylesheet">
    @vite(['resources/css/website.css', 'resources/js/website.js'])
</head>
<body class="site-body">
    <div class="site-announcement" role="region" aria-label="Announcement">
        <p>{{ $tagline }} — <span>{{ $siteName }}</span></p>
    </div>

    <header class="site-header">
        <div class="site-container site-header-inner">
            <a href="{{ route('website.home') }}" class="site-brand" aria-label="{{ $siteName }} — home">
                @include('website.partials.logo')
                <span class="site-brand-text">
                    <span class="site-brand-name">New Suraj Plastic Industry</span>
                    <span class="site-brand-tag">{{ $tagline }}</span>
                </span>
            </a>

            <button type="button" class="site-nav-toggle" aria-expanded="false" aria-controls="site-primary-nav" data-site-nav-toggle>
                <span class="sr-only">Menu</span>
                <span class="site-nav-toggle-bar" aria-hidden="true"></span>
                <span class="site-nav-toggle-bar" aria-hidden="true"></span>
                <span class="site-nav-toggle-bar" aria-hidden="true"></span>
            </button>

            <nav id="site-primary-nav" class="site-nav" aria-label="Primary" data-site-nav>
                <div class="site-nav-links">
                    @foreach ($nav as $item)
                        <a href="{{ route($item['route']) }}" @class(['site-nav-link', 'is-active' => request()->routeIs($item['route'])])>{{ $item['label'] }}</a>
                    @endforeach
                </div>
                <a href="{{ route('website.quote') }}" class="site-btn site-btn-nav site-nav-cta-mobile">Request a Quote</a>
            </nav>

            <a href="{{ route('website.quote') }}" class="site-btn site-header-cta site-header-cta--desktop">Request a Quote</a>
        </div>
    </header>

    <main id="main-content">
        @yield('content')
    </main>

    <footer class="site-footer">
        <div class="site-container site-footer-grid">
            <div>
                <a href="{{ route('website.home') }}" class="site-brand site-brand-footer">
                    @include('website.partials.logo')
                    <span class="site-brand-text">
                        <span class="site-brand-name">New Suraj Plastic Industry</span>
                        <span class="site-brand-tag">Plastic bag manufacturing</span>
                    </span>
                </a>
                <p class="site-footer-lead">Manufacturing plastic bags and packaging solutions for business customers. No online shop — enquiries and quotations by request.</p>
            </div>
            <div>
                <h2 class="site-footer-heading">Explore</h2>
                <ul class="site-footer-links">
                    @foreach ($nav as $item)
                        <li><a href="{{ route($item['route']) }}">{{ $item['label'] }}</a></li>
                    @endforeach
                    <li><a href="{{ route('website.quote') }}">Request a Quote</a></li>
                </ul>
            </div>
            <div>
                <h2 class="site-footer-heading">Contact</h2>
                @if ($contact === [])
                    <p class="site-muted">Phone, email, and location can be added when configured for this site.</p>
                @else
                    <ul class="site-footer-contact">
                        @isset($contact['address'])
                            <li>{{ $contact['address'] }}</li>
                        @endisset
                        @isset($contact['phone'])
                            <li><a href="tel:{{ preg_replace('/\s+/', '', $contact['phone']) }}">{{ $contact['phone'] }}</a></li>
                        @endisset
                        @isset($contact['email'])
                            <li><a href="mailto:{{ $contact['email'] }}">{{ $contact['email'] }}</a></li>
                        @endisset
                        @isset($contact['whatsapp'])
                            <li><a href="https://wa.me/{{ preg_replace('/\D+/', '', $contact['whatsapp']) }}" target="_blank" rel="noopener noreferrer">WhatsApp</a></li>
                        @endisset
                    </ul>
                @endif
                <a href="{{ route('login') }}" class="site-footer-staff">Staff login (MIS)</a>
            </div>
        </div>
        <div class="site-container site-footer-bottom">
            <p>&copy; {{ date('Y') }} {{ $siteName }}. All rights reserved.</p>
        </div>
    </footer>
</body>
</html>