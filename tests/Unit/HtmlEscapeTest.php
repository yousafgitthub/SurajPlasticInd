<?php

namespace Tests\Unit;

use App\Support\HtmlEscape;
use PHPUnit\Framework\TestCase;

class HtmlEscapeTest extends TestCase
{
    public function test_escapes_quotes_brackets_and_ampersands(): void
    {
        $this->assertSame(
            'A &amp; B &lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &#39;ok&#39;',
            HtmlEscape::text('A & B <script>alert("xss")</script> \'ok\''),
        );
    }

    public function test_preserves_urdu_text(): void
    {
        $this->assertSame('رسید', HtmlEscape::text('رسید'));
    }
}
