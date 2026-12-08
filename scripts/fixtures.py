"""Generate valid Word files whose size comes from referenced lossless images.

Usage: python scripts/fixtures.py OUTPUT_DIR [size in MiB ...]
No external dependencies. Each file is exactly the requested number of bytes.
"""
import io, math, random, struct, sys, zipfile, zlib
from pathlib import Path

def chunk(tag, data):
    return struct.pack('>I',len(data))+tag+data+struct.pack('>I',zlib.crc32(tag+data))

def image(index, target):
    width=384
    # Synthetic grayscale measurements; most bytes belong to pixel scanlines.
    height=max(1,(target-512)//(width+1))
    rng=random.Random(index)
    pixels=b''.join(b'\0'+rng.randbytes(width) for _ in range(height))
    base=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>2I5B',width,height,8,0,0,0,0))+chunk(b'IDAT',zlib.compress(pixels,0))
    remainder=target-len(base)-12
    if remainder<13: raise ValueError('Image sizing error')
    return base+chunk(b'tEXt',b'Note\0'+b' '*(remainder-17))+chunk(b'IEND',b'')

def fixture(directory, size):
    target=size*1024**2
    count=max(1,math.ceil(target/(2*1024**2)))
    names=[f'word/media/figure{i}.png' for i in range(count)]
    ns='http://schemas.openxmlformats.org/'
    w=ns+'wordprocessingml/2006/main'
    dr=ns+'drawingml/2006/'
    off=ns+'officeDocument/2006/relationships'
    rel=ns+'package/2006/relationships'
    p=lambda t:'<w:p><w:r><w:t>'+t+'</w:t></w:r></w:p>'
    body='<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Field manuscript '+str(size)+' MiB</w:t></w:r></w:p>'
    body+=p('বাংলা · हिन्दी · Field measurements')+'<w:tbl><w:tr><w:tc>'+p('Station')+'</w:tc><w:tc>'+p('Discharge')+'</w:tc></w:tr></w:tbl>'
    body+='<w:p><w:r><w:rPr><w:b/><w:color w:val="224466"/></w:rPr><w:t>Observed flow</w:t></w:r><m:oMath><m:f><m:num><m:r><m:t>Q</m:t></m:r></m:num><m:den><m:r><m:t>A</m:t></m:r></m:den></m:f></m:oMath></w:p>'
    body+=p('Field record and site interpretation. ' * 15)*max(2,size*2)
    for i in range(count):
        body+=f'<w:p><w:r><w:drawing><wp:inline><wp:extent cx="900000" cy="600000"/><wp:docPr id="{i+1}" name="Figure {i}" descr="Station raster {i}"/><a:graphic><a:graphicData uri="{dr}picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="{i}" name="figure{i}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId{i}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>'
    files={'[Content_Types].xml':f'<Types xmlns="{ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    '_rels/.rels':f'<Relationships xmlns="{rel}"><Relationship Id="doc" Type="{off}/officeDocument" Target="word/document.xml"/></Relationships>',
    'word/document.xml':f'<w:document xmlns:w="{w}" xmlns:r="{off}" xmlns:m="{off.rsplit("/",1)[0]}/math" xmlns:wp="{dr}wordprocessingDrawing" xmlns:a="{dr}main" xmlns:pic="{dr}picture"><w:body>{body}<w:sectPr/></w:body></w:document>',
    'word/_rels/document.xml.rels':f'<Relationships xmlns="{rel}">'+''.join(f'<Relationship Id="rId{i}" Type="{off}/image" Target="media/figure{i}.png"/>' for i in range(count))+'</Relationships>'}
    def write(z, sizes):
        for name,data in files.items():z.writestr(name,data)
        for i,(name,n) in enumerate(zip(names,sizes)):z.writestr(name,image(i,n) if n else b'')
    trial=io.BytesIO()
    with zipfile.ZipFile(trial,'w') as z:write(z,[0]*count)
    available=target-len(trial.getvalue())
    sizes=[available//count+(i<available%count) for i in range(count)]
    dest=directory/f'field-{size}.docx'
    with zipfile.ZipFile(dest,'w') as z:write(z,sizes)
    assert dest.stat().st_size==target
    print(f'{size} MiB, {count} referenced PNG images',flush=True)
if __name__=='__main__':
    directory=Path(sys.argv[1]);directory.mkdir(exist_ok=True,parents=True)
    for size in map(int,sys.argv[2:] or [1,5,10,25,50,100,150,200]): fixture(directory,size)

