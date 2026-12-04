@extends('website.layout')

@section('title', 'Request a Quote')

@section('content')
    <section class="site-page-hero site-page-hero-compact">
        <div class="site-container site-narrow">
            <p class="site-eyebrow">Request a Quote</p>
            <h1>Tell us about your bag requirement</h1>
            <p class="site-page-lead">We will review your specification and respond directly. This form is not a checkout — no prices or stock are shown on the public site.</p>
        </div>
    </section>

    <section class="site-section">
        <div class="site-container site-narrow">
            <div class="site-form-card">
                @if (session('quote_success'))
                    <div class="site-alert site-alert-success" role="status">Thank you. Your quote request was submitted successfully.</div>
                @endif
                <form method="post" action="{{ route('website.quote.store') }}" class="site-form">
                    @csrf
                    <div class="site-form-row">
                        <div class="site-form-field">
                            <label for="customer_name">Customer name</label>
                            <input id="customer_name" name="customer_name" type="text" value="{{ old('customer_name') }}" required autocomplete="name">
                            @error('customer_name')<p class="site-field-error">{{ $message }}</p>@enderror
                        </div>
                        <div class="site-form-field">
                            <label for="company_name">Company name</label>
                            <input id="company_name" name="company_name" type="text" value="{{ old('company_name') }}" autocomplete="organization">
                            @error('company_name')<p class="site-field-error">{{ $message }}</p>@enderror
                        </div>
                    </div>
                    <div class="site-form-row">
                        <div class="site-form-field">
                            <label for="phone">Phone</label>
                            <input id="phone" name="phone" type="tel" value="{{ old('phone') }}" required autocomplete="tel">
                            @error('phone')<p class="site-field-error">{{ $message }}</p>@enderror
                        </div>
                        <div class="site-form-field">
                            <label for="email">Email</label>
                            <input id="email" name="email" type="email" value="{{ old('email') }}" required autocomplete="email">
                            @error('email')<p class="site-field-error">{{ $message }}</p>@enderror
                        </div>
                    </div>
                    <div class="site-form-field">
                        <label for="product_requirement">Product requirement</label>
                        <textarea id="product_requirement" name="product_requirement" rows="4" required placeholder="Bag type, size, printing, handles, etc.">{{ old('product_requirement') }}</textarea>
                        @error('product_requirement')<p class="site-field-error">{{ $message }}</p>@enderror
                    </div>
                    <div class="site-form-field">
                        <label for="quantity">Quantity</label>
                        <input id="quantity" name="quantity" type="text" value="{{ old('quantity') }}" placeholder="Estimated order quantity">
                        @error('quantity')<p class="site-field-error">{{ $message }}</p>@enderror
                    </div>
                    <div class="site-form-field">
                        <label for="message">Additional message</label>
                        <textarea id="message" name="message" rows="3">{{ old('message') }}</textarea>
                        @error('message')<p class="site-field-error">{{ $message }}</p>@enderror
                    </div>
                    <button type="submit" class="site-btn site-btn-lg site-btn-block">Submit quote request</button>
                </form>
            </div>
        </div>
    </section>
@endsection