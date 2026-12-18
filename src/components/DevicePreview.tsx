import { stage } from '../utils/funnel';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Monitor, Smartphone } from 'lucide-react';
import './device-preview.css';

type Device = 'phone' | 'desktop';

// Scale the entire viewport, never crop a gift or change its data on a device switch.
export function DevicePreview({children, device, fill = false}: {
  children: ReactNode;
  device?: Device;
  fill?: boolean;
}) {
  const interacted = useRef(false);
  const preview = () => {
    if (interacted.current || !location.pathname.startsWith('/create/')) return;
    interacted.current = true;
    stage('preview_started');
  };
  const [choice, setChoice] = useState<Device>('phone');
  const desktop = (device ?? choice) === 'desktop';
  const area = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const width = desktop ? 1152 : 390;
  const height = desktop ? 720 : 780;
  useLayoutEffect(() => {
    const node = area.current;
    if (!node) return;
    const measure = () => {
      const available = fill ? node.clientHeight : window.innerHeight * .82;
      const ratio = Math.min(1,(node.clientWidth - (desktop ? 40 : 20)) / width,
        (available - (desktop ? 54 : 48)) / height);
      if (ratio > 0) setScale(ratio);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    window.addEventListener('resize', measure);
    return () => { observer.disconnect(); window.removeEventListener('resize', measure); };
  }, [width,height,desktop,fill]);
  return <div className={'sp-device'+(fill?' sp-device-fill':'')}>
    {!device && <div className="sp-devices" role="group" aria-label="Preview size">
      <button type="button" aria-pressed={!desktop} onClick={()=>setChoice('phone')}><Smartphone size={15}/>Phone</button>
      <button type="button" aria-pressed={desktop} onClick={()=>setChoice('desktop')}><Monitor size={15}/>Desktop</button>
    </div>}
    <div ref={area} className="sp-device-area">
      <div className={desktop?'sp-laptop':'sp-phone'}>
        <div className="sp-glass" style={{width:width*scale,height:height*scale}}>
          <div className="sp-viewport" onPointerDownCapture={preview} onKeyDownCapture={preview} style={{width,height,transform:'scale('+scale+')'}}>
            {children}
          </div>
        </div>
      </div>
    </div>
  </div>;
}
