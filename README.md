# 海上浇透大学 · 塔防游戏课堂演示

打开 https://demo.sj-tu.com/ ，等待右下角出现「可离线演示」。在同一浏览器和用户配置下使用，避免无痕窗口或清理站点数据。首次使用需要联网。游戏链接仍需要网络。

F 切换全屏，Esc 退出，方向键或翻页笔前进和后退，N 切换讲稿。演示前可预先断网刷新测试。

## 更新

独立检出时编辑 site 下的演示文件。若相邻存在 ../slides/index.html，构建会从该目录重新复制演示稿。缓存逻辑在 worker.js，运行 python3 build.py 生成 site/sw.js，再运行 wrangler deploy 发布到 Cloudflare Workers 静态资源。GitHub 提交本身不会触发部署。

新版本缓存完成后，关闭该站点的所有标签页再打开。
