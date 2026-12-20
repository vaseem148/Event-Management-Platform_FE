import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { Button, Card, EmptyState } from '../components/ui.jsx';

export default function NotFound() {
  const navigate = useNavigate();
  return (
    <div className="mx-auto max-w-xl pt-10">
      <Card className="grid-veil relative overflow-hidden">
        <EmptyState
          icon={Compass}
          title="That page does not exist"
          description="The link may be out of date, or the event it pointed at has been deleted."
          action={
            <div className="flex gap-2">
              <Button variant="outline" icon={ArrowLeft} onClick={() => navigate(-1)}>
                Go back
              </Button>
              <Button onClick={() => navigate('/')}>Open the dashboard</Button>
            </div>
          }
        />
      </Card>
    </div>
  );
}
