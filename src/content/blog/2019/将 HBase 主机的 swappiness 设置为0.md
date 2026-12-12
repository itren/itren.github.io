---
title: '将 HBase 主机的 swappiness 设置为0'
slug: 'hbase-swappiness-zero'
description: 'HBase 是一个对内存比较敏感的存储系统，所以需要将 Linux 系统的交换内存设置为0，否则当系统内存不足时如果出现内存交换会造成 HBase 与 Zookeeper 之间的会话超时，比较明显的问题就是 RegionServer 会经常挂掉。'
pubDate: '2019-06-28T23:29:53+08:00'
updatedDate: '2020-01-04T13:35:57+08:00'
category: '大数据与存储'
tags: ['hbase']
---

HBase 是一个对内存比较敏感的存储系统，所以需要将 Linux 系统的交换内存设置为0，否则当系统内存不足时如果出现内存交换会造成 HBase 与 Zookeeper 之间的会话超时，比较明显的问题就是 RegionServer 会经常挂掉。



*   将 swappines 临时设置为0

```
root# sysctl -w vm.swappiness=0
```

*   将 swappines 永久设置为0

```
root# echo "vm.swappiness = 0" >> /etc/sysctl.conf
```

* * *

上述配置摘自：https://www.packtpub.com/mapt/book/big_data_and_business_intelligence/9781849517140/8/ch08lvl1sec05/setting-vm.swappiness-to-0-to-avoid-swap

* * *
