'use client';

import React, { useState } from 'react';
import { useCoaster } from '@/context/CoasterContext';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

function formatCurrency(value: number) {
  return `$${value.toLocaleString()}`;
}

function PanelWrapper({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <Card className="absolute top-20 right-8 w-[360px] bg-slate-950/95 border-slate-700 shadow-xl z-50">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700">
        <h3 className="text-sm font-semibold tracking-wide text-white/90 uppercase">{title}</h3>
        <Button variant="ghost" size="icon" onClick={onClose} className="h-7 w-7 text-white/60 hover:text-white">
          ✕
        </Button>
      </div>
      <ScrollArea className="max-h-[360px]">
        <div className="p-4 space-y-4">{children}</div>
      </ScrollArea>
    </Card>
  );
}

function FinancesPanel({ onClose }: { onClose: () => void }) {
  const { state } = useCoaster();
  const { finances } = state;
  
  return (
    <PanelWrapper title="财务" onClose={onClose}>
      <div className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <div className="text-white/50 text-xs uppercase">现金</div>
          <div className="text-green-400 font-semibold">{formatCurrency(finances.cash)}</div>
        </div>
        <div>
          <div className="text-white/50 text-xs uppercase">利润</div>
          <div className={`font-semibold ${finances.profit >= 0 ? 'text-green-400' : 'text-red-400'}`}>
            {formatCurrency(finances.profit)}
          </div>
        </div>
      </div>
      
      <div className="space-y-2 text-sm">
        <div className="flex items-center justify-between text-white/80">
          <span>门票收入</span>
          <span className="text-green-300">{formatCurrency(finances.incomeAdmissions)}</span>
        </div>
        <div className="flex items-center justify-between text-white/80">
          <span>游乐票</span>
          <span className="text-green-300">{formatCurrency(finances.incomeRides)}</span>
        </div>
        <div className="flex items-center justify-between text-white/80">
          <span>餐饮</span>
          <span className="text-green-300">{formatCurrency(finances.incomeFood)}</span>
        </div>
        <div className="flex items-center justify-between text-white/80">
          <span>商店</span>
          <span className="text-green-300">{formatCurrency(finances.incomeShops)}</span>
        </div>
      </div>
      
      <div className="border-t border-slate-800 pt-3 space-y-2 text-sm">
        <div className="flex items-center justify-between text-white/70">
          <span>维护费</span>
          <span className="text-red-300">{formatCurrency(finances.expenseUpkeep)}</span>
        </div>
        <div className="flex items-center justify-between text-white/70">
          <span>工资</span>
          <span className="text-red-300">{formatCurrency(finances.expenseWages)}</span>
        </div>
      </div>
      
      {finances.history.length > 0 && (
        <div>
          <div className="text-xs uppercase text-white/50 tracking-wide mb-2">近几个月</div>
          <div className="space-y-2 text-xs text-white/70">
            {finances.history.slice(-4).map(point => (
              <div key={`${point.month}-${point.year}`} className="flex justify-between">
                <span>Y{point.year} M{point.month}</span>
                <span className={point.profit >= 0 ? 'text-green-300' : 'text-red-300'}>
                  {formatCurrency(point.profit)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </PanelWrapper>
  );
}

// Helper function to load example state with proper error handling
async function loadExampleState(
  filename: string,
  loadState: (stateString: string) => boolean,
  setActivePanel: (panel: 'none' | 'finances' | 'guests' | 'rides' | 'staff' | 'settings') => void
): Promise<void> {
  try {
    const response = await fetch(`/example-states-coaster/${filename}`);
    if (!response.ok) {
      console.error(`Failed to fetch ${filename}:`, response.status);
      alert(`Failed to load example state: ${response.status}`);
      return;
    }
    const exampleState = await response.json();
    const success = loadState(JSON.stringify(exampleState));
    if (success) {
      setActivePanel('none');
    } else {
      console.error('loadState returned false - invalid state format for', filename);
      alert('加载示例状态失败：格式无效');
    }
  } catch (e) {
    console.error('加载示例状态时出错：', e);
    alert(`Error loading example state: ${e}`);
  }
}

function SettingsPanel({ onClose }: { onClose: () => void }) {
  const { state, setParkSettings, exportState, loadState, setActivePanel, newGame, addMoney, clearGuests } = useCoaster();
  const { settings, gridSize } = state;
  
  const [importValue, setImportValue] = useState('');
  const [exportCopied, setExportCopied] = useState(false);
  const [importError, setImportError] = useState(false);
  const [importSuccess, setImportSuccess] = useState(false);
  const [showNewGameConfirm, setShowNewGameConfirm] = useState(false);
  const [newParkName, setNewParkName] = useState(settings.name);
  
  const handleCopyExport = async () => {
    const exported = exportState();
    await navigator.clipboard.writeText(exported);
    setExportCopied(true);
    setTimeout(() => setExportCopied(false), 2000);
  };
  
  const handleImport = () => {
    setImportError(false);
    setImportSuccess(false);
    if (importValue.trim()) {
      const success = loadState(importValue.trim());
      if (success) {
        setImportSuccess(true);
        setImportValue('');
        setTimeout(() => setImportSuccess(false), 2000);
      } else {
        setImportError(true);
      }
    }
  };
  
  return (
    <Dialog open={true} onOpenChange={() => onClose()}>
      <DialogContent className="max-w-[400px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>设置</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-6">
          {/* Park Settings */}
          <div>
            <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-3">乐园设置</div>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium">门票价格</label>
                <Input
                  type="number"
                  min={0}
                  value={settings.entranceFee}
                  onChange={(e) => setParkSettings({ entranceFee: Math.max(0, Number(e.target.value)) })}
                  className="mt-1"
                  disabled={settings.payPerRide}
                />
                {settings.payPerRide && (
                  <p className="text-xs text-muted-foreground mt-1">启用按次付费时不可用。</p>
                )}
              </div>
              <div className="flex items-center justify-between py-2">
                <div>
                  <div className="text-sm font-medium">按次付费</div>
                  <p className="text-xs text-muted-foreground">按每次游玩向游客收费，而非购买门票</p>
                </div>
                <Switch
                  checked={settings.payPerRide}
                  onCheckedChange={(checked) =>
                    setParkSettings({
                      payPerRide: checked,
                      entranceFee: checked ? 0 : settings.entranceFee,
                    })
                  }
                />
              </div>
              <div className="flex items-center justify-between py-2">
                <div>
                  <div className="text-sm font-medium">清除所有游客</div>
                  <p className="text-xs text-muted-foreground">Remove all guests from the park ({state.guests.length} guests)</p>
                </div>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={clearGuests}
                >
                  清除
                </Button>
              </div>
            </div>
          </div>
          
          <Separator />
          
          {/* Park Information */}
          <div>
            <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-3">乐园信息</div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>乐园名称</span>
                <span className="text-foreground">{settings.name}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>网格大小</span>
                <span className="text-foreground">{gridSize} x {gridSize}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>自动保存</span>
                <span className="text-green-400">已启用</span>
              </div>
            </div>
          </div>
          
          <Separator />
          
          {/* New Game */}
          {!showNewGameConfirm ? (
            <Button
              variant="destructive"
              className="w-full"
              onClick={() => setShowNewGameConfirm(true)}
            >
              开始新乐园
            </Button>
          ) : (
            <div className="space-y-3">
              <p className="text-muted-foreground text-sm text-center">确定吗？这将重置所有进度。</p>
              <Input
                value={newParkName}
                onChange={(e) => setNewParkName(e.target.value)}
                placeholder="新乐园名称..."
              />
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => setShowNewGameConfirm(false)}
                >
                  取消
                </Button>
                <Button
                  variant="destructive"
                  className="flex-1"
                  onClick={() => {
                    newGame(newParkName || '我的主题乐园');
                    setActivePanel('none');
                  }}
                >
                  重置
                </Button>
              </div>
            </div>
          )}
          
          <Separator />
          
          {/* Export Game */}
          <div>
            <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-3">导出游戏</div>
            <p className="text-muted-foreground text-xs mb-2">复制游戏状态以分享或备份</p>
            <Button
              variant="outline"
              className="w-full"
              onClick={handleCopyExport}
            >
              {exportCopied ? '✓ Copied!' : '复制游戏状态'}
            </Button>
          </div>
          
          {/* Import Game */}
          <div>
            <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-3">导入游戏</div>
            <p className="text-muted-foreground text-xs mb-2">粘贴游戏状态以加载</p>
            <textarea
              className="w-full h-20 bg-background border border-border rounded-md p-2 text-xs font-mono resize-none focus:outline-none focus:ring-1 focus:ring-ring"
              placeholder="在此粘贴游戏状态..."
              value={importValue}
              onChange={(e) => {
                setImportValue(e.target.value);
                setImportError(false);
                setImportSuccess(false);
              }}
            />
            {importError && (
              <p className="text-red-400 text-xs mt-1">游戏状态无效，请检查后重试。</p>
            )}
            {importSuccess && (
              <p className="text-green-400 text-xs mt-1">游戏加载成功！</p>
            )}
            <Button
              variant="outline"
              className="w-full mt-2"
              onClick={handleImport}
              disabled={!importValue.trim()}
            >
              加载游戏状态
            </Button>
          </div>
          
          <Separator />
          
          {/* Developer Tools */}
          <div>
            <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-3">开发者工具</div>
            <div className="space-y-2">
              <Button
                variant="outline"
                className="w-full"
                onClick={() => loadExampleState('example_state.json', loadState, setActivePanel)}
              >
                加载示例状态
              </Button>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => loadExampleState('example_state_2.json', loadState, setActivePanel)}
              >
                加载示例状态 2
              </Button>
              <Button
                variant="outline"
                className="w-full text-green-400 hover:text-green-300"
                onClick={() => addMoney(500000)}
              >
                +$500k (Cheat)
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function Panels() {
  const { state, setActivePanel } = useCoaster();
  
  if (state.activePanel === 'finances') {
    return <FinancesPanel onClose={() => setActivePanel('none')} />;
  }
  
  if (state.activePanel === 'settings') {
    return <SettingsPanel onClose={() => setActivePanel('none')} />;
  }
  
  return null;
}
