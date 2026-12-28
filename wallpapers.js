(() => {
  const button = document.querySelector('#download-all');
  const status = document.querySelector('#zip-status');
  const say = (en, arabic) => { status.textContent = document.documentElement.lang === 'ar' ? arabic : en; };
  const table = Uint32Array.from({length:256}, (_, n) => {
    for (let i=0; i<8; i++) n = (n>>>1) ^ ((n&1) ? 0xedb88320 : 0);
    return n;
  });
  // ZIP stored entries preserve the original JPEG bytes.
  function zip(files) {
    const parts = [], directory = [];
    let offset = 0, size = 0;
    const date = new Date();
    const stamp = ((date.getFullYear()-1980)<<9) | ((date.getMonth()+1)<<5) | date.getDate();
    for (const {name,data} of files) {
      const label = new TextEncoder().encode(name);
      let crc = -1;
      for (let i=0; i<data.length; i++) crc = table[(crc^data[i])&255] ^ (crc>>>8);
      for (const central of [false,true]) {
        const len = central ? 46 : 30;
        const header = new Uint8Array(len+label.length);
        const view = new DataView(header.buffer);
        const b = central ? 2 : 0;
        view.setUint32(0,central ? 0x02014b50 : 0x04034b50,true);
        if (central) {
          view.setUint16(4,20,true);
          view.setUint32(42,offset,true);
        }
        view.setUint16(4+b,20,true);
        view.setUint16(6+b,2048,true);
        view.setUint16(12+b,stamp,true);
        view.setUint32(14+b,~crc,true);
        view.setUint32(18+b,data.length,true);
        view.setUint32(22+b,data.length,true);
        view.setUint16(26+b,label.length,true);
        header.set(label,len);
        if (central) {directory.push(header); size+=header.length;}
        else parts.push(header,data);
      }
      offset += 30+label.length+data.length;
    }
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0,0x06054b50,true);
    end.setUint16(8,files.length,true);
    end.setUint16(10,files.length,true);
    end.setUint32(12,size,true);
    end.setUint32(16,offset,true);
    return new Blob([...parts,...directory,end],{type:'application/zip'});
  }
  button.onclick = async () => {
    if (button.disabled) return;
    button.disabled=true;
    status.hidden=false;
    const links = [...document.querySelectorAll('#wallpapers article a.get')];
    const files = [];
    let next=0, done=0, failed=false;
    const progress = () => say('Preparing '+done+' of '+links.length+'…','جاري تجهيز '+done+' من '+links.length+'…');
    progress();
    async function worker() {
      while (!failed && next<links.length) {
        const i=next++, link=links[i];
        for (let attempt=0; attempt<3; attempt++) {
          const ctrl = new AbortController();
          const timeout = setTimeout(()=>ctrl.abort(),60000);
          try {
            const res = await fetch(link.href,{signal:ctrl.signal});
            if (!res.ok) throw Error(res.status);
            const data = new Uint8Array(await res.arrayBuffer());
            if (data[0]!==255 || data[1]!==216 || data[data.length-1]!==217) throw Error('Incomplete JPG');
            const title=link.href.split('/').pop().replace('-3840.jpg','');
            files[i]={name:String(i+1).padStart(2,'0')+' - '+title+'.jpg',data};
            done++;
            if(!failed)progress();
            break;
          } catch(err) {
            if (attempt===2) throw err;
          } finally {clearTimeout(timeout);}
        }
      }
    }
    try {
      if(!links.length)throw Error('Missing gallery');
      await Promise.all([worker(),worker(),worker(),worker()]);
      const a=document.createElement('a');
      a.href=URL.createObjectURL(zip(files));
      a.download='Christmas-Vibes-Wallpapers-4K.zip';
      a.textContent=document.documentElement.lang==='ar'?'حفظ ملف ZIP':'Save ZIP';
      a.className='zip-save';
      say('Ready · ','جاهز · ');
      status.append(a);
      a.click();
      setTimeout(()=>{URL.revokeObjectURL(a.href);if(a.isConnected)status.hidden=true;},180000);
    } catch(err) {
      failed=true;
      say('Download interrupted. Please try again.','التحميل اتقطع. جرّب تاني.');
    } finally {button.disabled=false;}
  };
})();
