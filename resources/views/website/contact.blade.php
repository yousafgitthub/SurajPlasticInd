@extends('website.layout')

@section('title', 'Contact')
@section('meta_description', 'Contact New Suraj Plastic Industry for bag manufacturing enquiries. Name and phone are required.')

@section('content')
    <section class="site-page-hero">
        <div class="site-container">
            <p class="site-eyebrow">Contact</p>
            <h1>Enquiries &amp; quotations</h1>
            <p class="site-page-lead">Reach the factory for manufacturing enquiries. For bag type and quantity, use Request a Quote.</p>
        </div>
    </section>

    <section class="site-section">
        <div class="site-container site-contact-grid">
            <article class="site-info-card site-info-card--teal">
                <h2 class="site-section-title">Contact information</h2>
                @include('website.partials.contact-details', [
                    'showLabels' => true,
                    'listClass' => 'site-contact-list',
                    'emptyMessage' => 'When phone, email, WhatsApp, address, or hours are saved in Settings, they appear here.',
                ])
                <p class="site-section-cta"><a href="{{ route('website.quote') }}" class="site-btn">Request a Quote</a></p>
            </article>

            <div class="site-form-card site-form-card--elevated">
                <h2 class="site-h3">Quick enquiry</h2>
                @if (session('contact_success'))
                    <div class="site-alert site-alert-success" role="status">Thank you. Your message was received and stored for the factory to review.</div>
                @endif
                @if ($errors->any())
                    <div class="site-alert site-alert-error" role="alert">Please correct the highlighted fields and try again.</div>
                @endif
                <form method="post" action="{{ route('website.contact.store') }}" class="site-form">
                    @csrf
                    @include('website.partials.honeypot', ['id' => 'contact-website'])
                    <div class="site-form-field">
                        <label for="contact-name">Your name</label>
                        <input id="contact-name" name="name" type="text" value="{{ old('name') }}" required autocomplete="name">
                        @error('name')<p class="site-field-error">{{ $message }}</p>@enderror
                    </div>
                    <div class="site-form-field">
                        <label for="contact-phone">Contact number</label>
                        <input id="contact-phone" name="phone" type="tel" value="{{ old('phone') }}" required autocomplete="tel">
                        @error('phone')<p class="site-field-error">{{ $message }}</p>@enderror
                    </div>
                    <div class="site-form-field">
                        <label for="contact-email">Email <span class="site-optional">(optional)</span></label>
                        <input id="contact-email" name="email" type="email" value="{{ old('email') }}" autocomplete="email">
                        @error('email')<p class="site-field-error">{{ $message }}</p>@enderror
                    </div>
                    <div class="site-form-field">
                        <label for="contact-message">Message</label>
                        <textarea id="contact-message" name="message" rows="4" required>{{ old('message') }}</textarea>
                        @error('message')<p class="site-field-error">{{ $message }}</p>@enderror
                    </div>
                    <button type="submit" class="site-btn site-btn-lg site-btn-block">Send enquiry</button>
                </form>
            </div>
        </div>
    </section>
@endsection
