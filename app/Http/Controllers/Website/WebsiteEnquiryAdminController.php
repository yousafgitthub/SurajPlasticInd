<?php

namespace App\Http\Controllers\Website;

use App\Http\Controllers\Controller;
use App\Models\Mis\WebsiteEnquiry;
use App\Services\Mis\WebsiteEnquiryService;
use Inertia\Inertia;
use Inertia\Response;

class WebsiteEnquiryAdminController extends Controller
{
    public function index(): Response
    {
        $rows = WebsiteEnquiry::query()
            ->orderByDesc('id')
            ->limit(200)
            ->get()
            ->map(fn (WebsiteEnquiry $row) => [
                'id' => $row->id,
                'type' => $row->type,
                'customerName' => $row->customer_name,
                'companyName' => $row->company_name,
                'phone' => $row->phone,
                'email' => $row->email,
                'productType' => $row->product_type
                    ? (WebsiteEnquiryService::PRODUCT_TYPES[$row->product_type] ?? $row->product_type)
                    : null,
                'productRequirement' => $row->product_requirement,
                'quantity' => $row->quantity,
                'message' => $row->message,
                'createdAt' => optional($row->created_at)?->timezone('Asia/Karachi')?->format('Y-m-d H:i'),
            ])
            ->all();

        return Inertia::render('enquiries', [
            'enquiries' => $rows,
        ]);
    }
}
