"use client";

import React, { useState, useEffect } from "react";
import { Card, Badge, Skeleton, Button } from "@commercex/ui";
import { ScrollText, CheckCircle2, XCircle, Clock, RefreshCw, AlertCircle } from "lucide-react";
import { getNotificationLogs } from "./actions";

export function LogsManager() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchLogs = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    const res = await getNotificationLogs(50);
    if (res.success && res.logs) {
      setLogs(res.logs);
    }
    
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => {
    fetchLogs();
    
    // Auto refresh every 10 seconds for real-time feel
    const interval = setInterval(() => {
      fetchLogs(true);
    }, 10000);
    
    return () => clearInterval(interval);
  }, []);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "SENT":
        return <Badge variant="default" className="bg-green-500/10 text-green-700 hover:bg-green-500/20 border-green-200 shadow-none"><CheckCircle2 className="h-3 w-3 mr-1" />Sent</Badge>;
      case "FAILED":
        return <Badge variant="destructive" className="bg-destructive/10 text-destructive hover:bg-destructive/20 border-destructive/20 shadow-none"><XCircle className="h-3 w-3 mr-1" />Failed</Badge>;
      case "PROCESSING":
        return <Badge variant="secondary" className="bg-amber-500/10 text-amber-600 border-amber-200 shadow-none animate-pulse"><Clock className="h-3 w-3 mr-1" />Processing</Badge>;
      default:
        return <Badge variant="outline" className="shadow-none">{status}</Badge>;
    }
  };

  return (
    <Card className="flex flex-col shadow-lg border-border/50 bg-background/50 backdrop-blur-sm overflow-hidden h-[85vh]">
      <div className="p-5 border-b flex items-center justify-between bg-muted/20">
        <div>
          <h3 className="font-semibold text-lg flex items-center gap-2">
            <ScrollText className="h-5 w-5 text-primary" /> Delivery Logs
          </h3>
          <p className="text-xs text-muted-foreground mt-1">Real-time logs for outgoing notifications</p>
        </div>
        <Button 
          variant="outline" 
          size="sm" 
          onClick={() => fetchLogs(true)} 
          disabled={refreshing || loading}
          className="gap-2"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin text-primary" : ""}`} />
          Refresh
        </Button>
      </div>

      <div className="flex-1 overflow-auto p-0">
        {loading ? (
          <div className="space-y-4 p-6">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : logs.length === 0 ? (
          <div className="text-sm text-muted-foreground text-center py-20 flex flex-col items-center">
            <ScrollText className="h-10 w-10 text-muted-foreground/30 mb-4" />
            No delivery logs found.
          </div>
        ) : (
          <div className="divide-y divide-border">
            {logs.map((log) => (
              <div key={log.id} className="p-4 hover:bg-muted/30 transition-colors">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-3">
                    {getStatusBadge(log.status)}
                    <span className="text-sm font-semibold text-foreground tracking-tight">{log.eventType}</span>
                  </div>
                  <span className="text-xs text-muted-foreground font-mono">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </div>
                
                <div className="flex flex-wrap gap-x-6 gap-y-2 mt-3">
                  <div className="flex flex-col">
                    <span className="text-[10px] text-muted-foreground uppercase font-semibold tracking-wider">Channel</span>
                    <span className="text-sm font-medium">{log.channel}</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[10px] text-muted-foreground uppercase font-semibold tracking-wider">Provider</span>
                    <span className="text-sm font-medium">{log.providerCode}</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[10px] text-muted-foreground uppercase font-semibold tracking-wider">Sender</span>
                    <span className="text-sm font-medium font-mono bg-muted/50 px-1.5 rounded">{log.metadata?.envelope?.from || log.metadata?.from || 'Default'}</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[10px] text-muted-foreground uppercase font-semibold tracking-wider">Recipient</span>
                    <span className="text-sm font-medium font-mono bg-muted/50 px-1.5 rounded text-primary">{log.recipient}</span>
                  </div>
                </div>

                {log.status === "FAILED" && log.errorMessage && (
                  <div className="mt-3 p-3 rounded-lg bg-destructive/5 border border-destructive/10 text-xs text-destructive flex gap-2 items-start">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold block mb-0.5">Delivery Error:</span>
                      {log.errorMessage}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}
