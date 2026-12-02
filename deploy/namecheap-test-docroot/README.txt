Upload these 2 files into cPanel File Manager:
  /home/shopoqze/test.shopledgerapp.com/
Files: index.php, .htaccess

Then in cPanel Terminal run:
  ln -sfn /home/shopoqze/repos/surajplasticind-test/public/build /home/shopoqze/test.shopledgerapp.com/build

Or copy the build folder if symlinks are disabled.