<?php

namespace App\Http\Controllers\Website;

use App\Http\Controllers\Controller;
use App\Http\Requests\Website\StoreContactEnquiryRequest;
use App\Models\Mis\WebsiteEnquiry;
use App\Services\Mis\WebsiteEnquiryService;
use Illuminate\Http\RedirectResponse;

class ContactEnquiryController extends Controller
{
    public function __construct(private readonly WebsiteEnquiryService $enquiries) {}

    public function store(StoreContactEnquiryRequest $request): RedirectResponse
    {
        if ($this->enquiries->isHoneypot($request)) {
            return redirect()->route('website.contact')->with('contact_success', true);
        }

        $validated = $request->safe()->except(['website']);
        $this->enquiries->record(WebsiteEnquiry::TYPE_CONTACT, [
            'customer_name' => $validated['name'],
            'phone' => $validated['phone'],
            'email' => $validated['email'] ?? null,
            'message' => $validated['message'],
        ], $request);

        return redirect()
            ->route('website.contact')
            ->with('contact_success', true);
    }
}
