<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Facades\Lang;

class ResetPasswordNotification extends Notification
{
    public function __construct(
        #[\SensitiveParameter] public string $token,
        public string $mailLocale = 'en',
    ) {}

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $locale = $this->mailLocale === 'ur' ? 'ur' : 'en';
        $previous = app()->getLocale();
        app()->setLocale($locale);

        $expire = (int) config('auth.passwords.'.config('auth.defaults.passwords').'.expire', 60);
        $url = url(route('password.reset', [
            'token' => $this->token,
            'email' => $notifiable->getEmailForPasswordReset(),
        ], false));

        $message = (new MailMessage)
            ->subject(Lang::get('Reset your New Suraj Plastic Industry password'))
            ->view('mail.reset-password', [
                'url' => $url,
                'expire' => $expire,
                'locale' => $locale,
                'company' => config('app.name', 'New Suraj Plastic Industry'),
            ]);

        app()->setLocale($previous);

        return $message;
    }
}
