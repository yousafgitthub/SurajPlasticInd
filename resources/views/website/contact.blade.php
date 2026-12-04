@extends('website.layout')

@section('title', 'Contact Us')

@section('content')
    @php
        $contact = array_filter(config('website.contact', []), fn ($value) => filled($value));
    @endphp

    <section class="site-page-hero">
        <div class="site-container">
            <p class="site-eyebrow">Contact Us</p>
            <h1>Enquiries &amp; quotations</h1>
            <p class="site-page-lead">Reach out for manufacturing enquiries. For detailed requirements, use Request a Quote.</p>
        </div>
    </section>

    <section class="site-section">
        <div class="site-container site-contact-grid">
            <div>
                <h2 class="site-section-title">Contact information</h2>
                @if ($contact === [])
                    <p class="site-prose site-muted">When phone, email, WhatsApp, or address are configured for this deployment, they will appear here.</p>
                @else
                    <ul class="site-contact-list">
                        @isset($contact['address'])
                            <li><span class="site-contact-label">Location</span>{{ $contact['address'] }}</li>
                        @endisset
                        @isset($contact['phone'])
                            <li><span class="site-contact-label">Phone</span><a href="tel:{{ preg_replace('/\s+/', '', $contact['phone']) }}">{{ $contact['phone'] }}</a></li>
                        @endisset
                        @isset($contact['email'])
                            <li><span class="site-contact-label">Email</span><a href="mailto:{{ $contact['email'] }}">{{ $contact['email'] }}</a></li>
                        @endisset
                        @isset($contact['whatsapp'])
                            <li><span class="site-contact-label">WhatsApp</span><a href="https://wa.me/{{ preg_replace('/\D+/', '', $contact['whatsapp']) }}" target="_blank" rel="noopener noreferrer">{{ $contact['whatsapp'] }}</a></li>
                        @endisset
                    </ul>
                @endif
                <p class="site-section-cta"><a href="{{ route('website.quote') }}" class="site-btn">Request a Quote</a></p>
            </div>

            <div class="site-form-card">
                <h2 class="site-h3">Quick enquiry</h2>
                @if (session('contact_success'))
                    <div class="site-alert site-alert-success" role="status">Thank you — we received your message and will follow up.</div>
                @endif
                <form method="post" action="{{ route('website.contact.store') }}" class="site-form">
                    @csrf
                    <div class="site-form-field">
                        <label for="contact-name">Your name</label>
                        <input id="contact-name" name="name" type="text" value="{{ old('name') }}" required autocomplete="name">
                        @error('name')<p class="site-field-error">{{ $message }}</p>@enderror
                    </div>
                    <div class="site-form-field">
                        <label for="contact-email">Email</label>
                        <input id="contact-email" name="email" type="email" value="{{ old('email') }}" required autocomplete="email">
                        @error('email')<p class="site-field-error">{{ $message }}</p>@enderror
                    </div>
                    <div class="site-form-field">
                        <label for="contact-phone">Phone <span class="site-optional">(optional)</span></label>
                        <input id="contact-phone" name="phone" type="tel" value="{{ old('phone') }}" autocomplete="tel">
                        @error('phone')<p class="site-field-error">{{ $message }}</p>@enderror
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