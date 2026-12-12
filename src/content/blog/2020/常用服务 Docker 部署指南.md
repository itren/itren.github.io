---
title: '常用服务 Docker 部署指南'
slug: 'common-services-docker-deploy'
description: '维护常见的服务 Docker 部署的命令，方便快速搭建服务。'
pubDate: '2020-12-19T21:29:03+08:00'
category: '效率与工具'
tags: ['docker']
---

维护常见的服务 Docker 部署的命令，方便快速搭建服务。



## MySQL

```
docker run -itd --restart=unless-stopped --name mysql6-test -p 3306:3306 -e MYSQL_ROOT_PASSWORD=123456 mysql:5.6
```
注：部署 MySQL 5.6 版本，端口：3306，密码：123456
