<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="brand-logo" content="{{ asset('images/ns-logo.png') }}">
        <link rel="icon" type="image/png" href="{{ asset('images/ns-logo.png') }}">
        <link rel="preload" as="image" href="{{ asset('images/ns-logo.png') }}">
        <title inertia>New Suraj Plastic Industry</title>
        <link rel="preconnect" href="https://fonts.bunny.net">
        <link href="https://fonts.bunny.net/css?family=inter:400,500,600,700&family=noto-naskh-arabic:400,700&family=noto-nastaliq-urdu:400" rel="stylesheet" />
        @viteReactRefresh
        @vite(['resources/js/app.tsx'])
        @inertiaHead
    </head>
    <body class="antialiased" style="--font-inter: 'Inter', 'Segoe UI', sans-serif;">
        @inertia
    </body>
</html>