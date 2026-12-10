@php
    $siteName = config('website.name');
    $tagline = config('website.tagline');
    $contactService = app(\App\Support\Website\WebsiteContact::class);
    $contact = $contactService->details();
    $pageTitle = View::hasSection('title') ? trim(View::yieldContent('title')) : 'Plastic bag manufacturing';
    $fullTitle = $pageTitle.' · '.$siteName;
    $metaDescription = trim(View::yieldContent('meta_description')) ?: ($siteName.' manufactures plastic shopping bags, printed bags, and packaging for business customers in Pakistan.');
    $canonical = url()->current();
    $ogImage = \App\Support\VersionedAsset::url('images/dash-factory-banner.jpg');
    $nav = [
        ['label' => 'Home', 'route' => 'website.home'],
        ['label' => 'About', 'route' => 'website.about'],
        ['label' => 'Products', 'route' => 'website.products'],
        ['label' => 'Manufacturing', 'route' => 'website.manufacturing'],
        ['label' => 'Quality', 'route' => 'website.quality'],
        ['label' => 'Gallery', 'route' => 'website.gallery'],
        ['label' => 'Contact', 'route' => 'website.contact'],
    ];
@endphp
<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>{{ $fullTitle }}</title>
    <meta name="description" content="{{ $metaDescription }}">
    <link rel="canonical" href="{{ $canonical }}">
    <meta property="og:site_name" content="{{ $siteName }}">
    <meta property="og:title" content="{{ $fullTitle }}">
    <meta property="og:description" content="{{ $metaDescription }}">
    <meta property="og:type" content="website">
    <meta property="og:url" content="{{ $canonical }}">
    <meta property="og:image" content="{{ $ogImage }}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="{{ $fullTitle }}">
    <meta name="twitter:description" content="{{ $metaDescription }}">
    <link rel="preconnect" href="https://fonts.bunny.net">
    <link href="https://fonts.bunny.net/css?family=plus-jakarta-sans:400,500,600,700,800" rel="stylesheet">
    @vite(['resources/css/website.css', 'resources/js/website.js'])
</head>
<body class="site-body">
    <a class="site-skip" href="#main-content">Skip to content</a>
    <div class="site-announcement" role="region" aria-label="Announcement">
        <p>{{ $tagline }} — <span>{{ $siteName }}</span></p>
    </div>

    <header class="site-header">
        <div class="site-container site-header-inner">
            <a href="{{ route('website.home') }}" class="site-brand" aria-label="{{ $siteName }} — home">
                @include('website.partials.logo')
                <span class="site-brand-text">
                    <span class="site-brand-name">{{ $siteName }}</span>
                    <span class="site-brand-tag">Plastic bag manufacturing</span>
                </span>
            </a>

            <nav id="site-primary-nav" class="site-nav" aria-label="Primary" data-site-nav>
                <div class="site-nav-links">
                    @foreach ($nav as $item)
                        <a href="{{ route($item['route']) }}" @class(['site-nav-link', 'is-active' => request()->routeIs($item['route'])])>{{ $item['label'] }}</a>
                    @endforeach
                </div>
                <a href="{{ route('website.quote') }}" class="site-btn site-btn-nav site-nav-cta-mobile">Request a Quote</a>
            </nav>

            <a href="{{ route('website.quote') }}" class="site-btn site-header-cta">
                <span class="site-header-cta-full">Request a Quote</span>
                <span class="site-header-cta-short">Quote</span>
            </a>

            <button type="button" class="site-nav-toggle" aria-expanded="false" aria-controls="site-primary-nav" data-site-nav-toggle>
                <span class="sr-only">Menu</span>
                <span class="site-nav-toggle-bar" aria-hidden="true"></span>
                <span class="site-nav-toggle-bar" aria-hidden="true"></span>
                <span class="site-nav-toggle-bar" aria-hidden="true"></span>
            </button>
        </div>
    </header>
    <div class="site-nav-backdrop" data-site-nav-backdrop hidden></div>

    <main id="main-content">
        @yield('content')
    </main>

    <footer class="site-footer">
        <div class="site-container site-footer-grid">
            <div>
                <a href="{{ route('website.home') }}" class="site-brand site-brand-footer">
                    @include('website.partials.logo')
                    <span class="site-brand-text">
                        <span class="site-brand-name">{{ $siteName }}</span>
                        <span class="site-brand-tag">Plastic bag manufacturing</span>
                    </span>
                </a>
                <p class="site-footer-lead">A plastic bag manufacturing factory. This website introduces our products and takes enquiries — it is not an online shop.</p>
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
                @include('website.partials.contact-details', [
                    'contactService' => $contactService,
                    'contact' => $contact,
                    'emptyMessage' => 'Contact details appear here when they are saved in Settings.',
                ])
                <a href="{{ \App\Support\HostContext::staffLoginUrl() }}" class="site-footer-staff">Staff login (MIS)</a>
            </div>
        </div>
        <div class="site-container site-footer-bottom">
            <p>&copy; {{ date('Y') }} {{ $siteName }}. All rights reserved.</p>
        </div>
    </footer>
</body>
</html>
