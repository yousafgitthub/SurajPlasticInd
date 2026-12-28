@php
    $isUrdu = ($locale ?? 'en') === 'ur';
    $dir = $isUrdu ? 'rtl' : 'ltr';
    $align = $isUrdu ? 'right' : 'left';
@endphp
<!DOCTYPE html>
<html lang="{{ $isUrdu ? 'ur' : 'en' }}" dir="{{ $dir }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>{{ $isUrdu ? 'پاس ورڈ دوبارہ مقرر کریں' : 'Reset your password' }}</title>
</head>
<body style="margin:0;padding:0;background:#f4f7f8;font-family:{{ $isUrdu ? "'Noto Naskh Arabic', Tahoma, sans-serif" : "Arial, Helvetica, sans-serif" }};">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f7f8;padding:24px 12px;">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #dbe4ea;">
                    <tr>
                        <td style="background:#0f2744;padding:20px 24px;text-align:{{ $align }};">
                            <p style="margin:0;color:#ffffff;font-size:18px;font-weight:700;">{{ $company }}</p>
                            <p style="margin:6px 0 0;color:#99f6e4;font-size:13px;">{{ $isUrdu ? 'فیکٹری انتظامی نظام' : 'Factory Management System' }}</p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:24px;text-align:{{ $align }};color:#0f172a;font-size:15px;line-height:1.7;">
                            <p style="margin:0 0 12px;">{{ $isUrdu ? 'آپ کے اکاؤنٹ کے لیے پاس ورڈ ری سیٹ کی درخواست موصول ہوئی ہے۔' : 'We received a password reset request for your factory account.' }}</p>
                            <p style="margin:0 0 20px;">{{ $isUrdu ? 'نیا پاس ورڈ مقرر کرنے کے لیے نیچے دیا گیا بٹن استعمال کریں۔' : 'Use the button below to choose a new password.' }}</p>
                            <p style="margin:0 0 20px;text-align:center;">
                                <a href="{{ $url }}" style="display:inline-block;background:#0d9488;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:10px;">
                                    {{ $isUrdu ? 'پاس ورڈ دوبارہ مقرر کریں' : 'Reset Password' }}
                                </a>
                            </p>
                            <p style="margin:0 0 12px;">{{ $isUrdu ? 'یہ لنک '.$expire.' منٹ بعد ختم ہو جائے گا۔' : 'This password reset link will expire in '.$expire.' minutes.' }}</p>
                            <p style="margin:0 0 12px;">{{ $isUrdu ? 'اگر آپ نے یہ درخواست نہیں کی تو اس ای میل کو نظر انداز کریں۔ آپ کا پاس ورڈ تبدیل نہیں ہوگا۔' : 'If you did not request a password reset, you can ignore this email. Your password will stay the same.' }}</p>
                            <p style="margin:16px 0 0;color:#64748b;font-size:12px;word-break:break-all;">{{ $isUrdu ? 'اگر بٹن کام نہ کرے تو یہ لنک کاپی کریں:' : 'If the button does not work, copy this link:' }}<br>{{ $url }}</p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
