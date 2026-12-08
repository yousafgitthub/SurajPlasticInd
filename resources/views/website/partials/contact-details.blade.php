@php
    /** @var \App\Support\Website\WebsiteContact $contactService */
    $contactService = $contactService ?? app(\App\Support\Website\WebsiteContact::class);
    $contact = $contact ?? $contactService->details();
    $listClass = $listClass ?? 'site-footer-contact';
@endphp
@if ($contact === [])
    <p class="site-muted">{{ $emptyMessage ?? 'Phone, email, and location can be added in Settings.' }}</p>
@else
    <ul class="{{ $listClass }}">
        @isset($contact['address'])
            <li>
                @if (! empty($showLabels))
                    <span class="site-contact-label">Location</span>
                @endif
                {{ $contact['address'] }}
            </li>
        @endisset
        @isset($contact['phone'])
            @php $tel = $contactService->telHref($contact['phone']); @endphp
            <li>
                @if (! empty($showLabels))
                    <span class="site-contact-label">Phone</span>
                @endif
                @if ($tel)
                    <a href="{{ $tel }}">{{ $contact['phone'] }}</a>
                @else
                    {{ $contact['phone'] }}
                @endif
            </li>
        @endisset
        @isset($contact['email'])
            @php $mailto = $contactService->mailtoHref($contact['email']); @endphp
            <li>
                @if (! empty($showLabels))
                    <span class="site-contact-label">Email</span>
                @endif
                @if ($mailto)
                    <a href="{{ $mailto }}">{{ $contact['email'] }}</a>
                @else
                    {{ $contact['email'] }}
                @endif
            </li>
        @endisset
        @isset($contact['whatsapp'])
            @php $wa = $contactService->whatsappHref($contact['whatsapp']); @endphp
            <li>
                @if (! empty($showLabels))
                    <span class="site-contact-label">WhatsApp</span>
                @endif
                @if ($wa)
                    <a href="{{ $wa }}" target="_blank" rel="noopener noreferrer">{{ $contact['whatsapp'] }}</a>
                @else
                    {{ $contact['whatsapp'] }}
                @endif
            </li>
        @endisset
        @isset($contact['hours'])
            <li>
                @if (! empty($showLabels))
                    <span class="site-contact-label">Hours</span>
                @endif
                {{ $contact['hours'] }}
            </li>
        @endisset
    </ul>
@endif
