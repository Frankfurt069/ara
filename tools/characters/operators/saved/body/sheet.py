import sys
from PIL import Image
out,size,cols,*f=sys.argv[1:]; size=int(size); cols=int(cols)
ims=[Image.open(x).convert('RGB') for x in f]; print([i.size for i in ims])
rows=-(-len(ims)//cols); S=Image.new('RGB',(cols*size,rows*size))
for n,i in enumerate(ims): i.thumbnail((size,size)); S.paste(i,((n%cols)*size,(n//cols)*size))
S.save(out)
