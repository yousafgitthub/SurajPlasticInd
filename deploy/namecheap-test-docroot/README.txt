Upload these 2 files into cPanel File Manager:
  /home/shopoqze/test.shopledgerapp.com/
Files: index.php, .htaccess

Then in cPanel Terminal run (symlinks for static assets — without these, /build and /images hit Laravel and break Vite + dashboard photos):
  ln -sfn /home/shopoqze/repos/surajplasticind-test/public/build /home/shopoqze/test.shopledgerapp.com/build
  ln -sfn /home/shopoqze/repos/surajplasticind-test/public/images /home/shopoqze/test.shopledgerapp.com/images
  ln -sfn /home/shopoqze/repos/surajplasticind-test/public/storage /home/shopoqze/test.shopledgerapp.com/storage

Or copy those folders if symlinks are disabled.