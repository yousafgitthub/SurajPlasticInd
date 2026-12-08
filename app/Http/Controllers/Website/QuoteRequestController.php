<?php

namespace App\Http\Controllers\Website;

use App\Http\Controllers\Controller;
use App\Http\Requests\Website\StoreQuoteEnquiryRequest;
use App\Models\Mis\WebsiteEnquiry;
use App\Services\Mis\WebsiteEnquiryService;
use Illuminate\Http\RedirectResponse;
use Illuminate\View\View;

class QuoteRequestController extends Controller
{
    public function __construct(private readonly WebsiteEnquiryService $enquiries) {}

    public function create(): View
    {
        return view('website.quote', [
            'productTypes' => WebsiteEnquiryService::PRODUCT_TYPES,
        ]);
    }

    public function store(StoreQuoteEnquiryRequest $request): RedirectResponse
    {
        if ($this->enquiries->isHoneypot($request)) {
            return redirect()->route('website.quote')->with('quote_success', true);
        }

        $validated = $request->safe()->except(['website']);
        $this->enquiries->record(WebsiteEnquiry::TYPE_QUOTE, [
            'customer_name' => $validated['customer_name'],
            'company_name' => $validated['company_name'] ?? null,
            'phone' => $validated['phone'],
            'email' => $validated['email'] ?? null,
            'product_type' => $validated['product_type'] ?? null,
            'product_requirement' => $validated['product_requirement'] ?? null,
            'quantity' => $validated['quantity'] ?? null,
            'message' => $validated['message'] ?? null,
        ], $request);

        return redirect()
            ->route('website.quote')
            ->with('quote_success', true);
    }
}
