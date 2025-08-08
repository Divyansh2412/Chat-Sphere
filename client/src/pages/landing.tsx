import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function Landing() {
  return (
    <div className="min-h-screen bg-whatsapp-light flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardContent className="pt-6">
          <div className="text-center space-y-6">
            <div className="space-y-2">
              <div className="w-16 h-16 bg-whatsapp-primary rounded-full flex items-center justify-center mx-auto">
                <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.49 1.32 5.02L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2M8.53 7.33c.16 0 .31 0 .45.01.14 0 .29-.05.43.33.18.47 1.17 2.84 1.27 3.04.11.2.18.43.04.7-.13.26-.2.42-.4.65-.2.23-.42.51-.6.68-.2.19-.41.4-.18.78.24.37 1.07 1.76 2.29 2.85 1.57 1.4 2.9 1.84 3.31 2.04.41.2.65.17.89-.1.24-.26.98-1.14 1.24-1.53.26-.4.52-.33.87-.2.36.14 2.29 1.08 2.68 1.27.4.2.67.29.77.45.1.16.1.93-.24 1.82-.35.9-2.07 1.75-2.84 1.86-.77.1-1.74.06-2.83-.73-.65-.48-1.49-1.06-2.61-2.33C9.58 16.64 8.5 14.77 8.5 13.2c0-1.18.45-2.24 1.21-3.02C10.48 9.4 11.22 8.97 12.04 8.97"/>
                </svg>
              </div>
              <h1 className="text-2xl font-semibold text-whatsapp-dark">WhatsApp Web</h1>
              <p className="text-whatsapp-gray">
                Send and receive messages without keeping your phone online.
              </p>
            </div>
            
            <Button 
              onClick={() => window.location.href = '/api/login'}
              className="w-full bg-whatsapp-primary hover:bg-whatsapp-secondary text-white"
            >
              Get Started
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
