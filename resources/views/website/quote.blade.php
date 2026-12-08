@extends('website.layout')

@section('title', 'Request a Quote')
@section('meta_description', 'Request a plastic bag manufacturing quote from New Suraj Plastic Industry. Name and phone are required.')

@section('content')
    <section class="site-page-hero site-page-hero-compact">
        <div class="site-container site-narrow">
            <p class="site-eyebrow">Request a Quote</p>
            <h1>Tell us about your bag requirement</h1>
            <p class="site-page-lead">This form stores your enquiry for the factory to review. It is not a checkout, and no prices are shown on this site.</p>
        </div>
    </section>

    <section class="site-section">
        <div class="site-container site-narrow">
            <div class="site-form-card site-form-card--elevated">
                @if (session('quote_success'))
                    <div class="site-alert site-alert-success" role="status">Thank you. Your quote request was received and stored for the factory to review.</div>
                @endif
                @if ($errors->any())
                    <div class="site-alert site-alert-error" role="alert">Please correct the highlighted fields and try again.</div>
                @endif
                <form method="post" action="{{ route('website.quote.store') }}" class="site-form">
                    @csrf
                    @include('website.partials.honeypot', ['id' => 'quote-website'])
                    <div class="site-form-row">
                        <div class="site-form-field">
                            <label for="customer_name">Customer name</label>
                            <input id="customer_name" name="customer_name" type="text" value="{{ old('customer_name') }}" required autocomplete="name">
                            @error('customer_name')<p class="site-field-error">{{ $message }}</p>@enderror
                        </div>
                        <div class="site-form-field">
                            <label for="company_name">Company name <span class="site-optional">(optional)</span></label>
                            <input id="company_name" name="company_name" type="text" value="{{ old('company_name') }}" autocomplete="organization">
                            @error('company_name')<p class="site-field-error">{{ $message }}</p>@enderror
                        </div>
                    </div>
                    <div class="site-form-row">
                        <div class="site-form-field">
                            <label for="phone">Contact number</label>
                            <input id="phone" name="phone" type="tel" value="{{ old('phone') }}" required autocomplete="tel">
                            @error('phone')<p class="site-field-error">{{ $message }}</p>@enderror
                        </div>
                        <div class="site-form-field">
                            <label for="email">Email <span class="site-optional">(optional)</span></label>
                            <input id="email" name="email" type="email" value="{{ old('email') }}" autocomplete="email">
                            @error('email')<p class="site-field-error">{{ $message }}</p>@enderror
                        </div>
                    </div>
                    <div class="site-form-field">
                        <label for="product_type">Product / bag type</label>
                        <select id="product_type" name="product_type">
                            <option value="">Select a type</option>
                            @foreach ($productTypes as $value => $label)
                                <option value="{{ $value }}" @selected(old('product_type') === $value)>{{ $label }}</option>
                            @endforeach
                        </select>
                        @error('product_type')<p class="site-field-error">{{ $message }}</p>@enderror
                    </div>
                    <div class="site-form-field">
                        <label for="product_requirement">Requirement details</label>
                        <textarea id="product_requirement" name="product_requirement" rows="4" placeholder="Size, printing, handles, colour, or other details">{{ old('product_requirement') }}</textarea>
                        @error('product_requirement')<p class="site-field-error">{{ $message }}</p>@enderror
                    </div>
                    <div class="site-form-field">
                        <label for="quantity">Quantity <span class="site-optional">(optional)</span></label>
                        <input id="quantity" name="quantity" type="text" value="{{ old('quantity') }}" placeholder="Estimated order quantity">
                        @error('quantity')<p class="site-field-error">{{ $message }}</p>@enderror
                    </div>
                    <div class="site-form-field">
                        <label for="message">Additional remarks <span class="site-optional">(optional)</span></label>
                        <textarea id="message" name="message" rows="3">{{ old('message') }}</textarea>
                        @error('message')<p class="site-field-error">{{ $message }}</p>@enderror
                    </div>
                    <button type="submit" class="site-btn site-btn-lg site-btn-block">Submit quote request</button>
                </form>
            </div>
        </div>
    </section>
@endsection
