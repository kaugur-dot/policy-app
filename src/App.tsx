import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  FileText, 
  Workflow, 
  CheckCircle2, 
  AlertCircle, 
  ChevronRight, 
  Play, 
  Search,
  Database,
  ArrowRight,
  Loader2,
  X,
  FileUp
} from 'lucide-react';
import { cn } from './lib/utils';
import { extractWorkflowFromPolicy, validateCaseAgainstRules, ExtractedWorkflow } from './services/geminiService';
import { WorkflowGraph } from './components/WorkflowGraph';
import ReactMarkdown from 'react-markdown';
import * as pdfjsLib from 'pdfjs-dist';

// Configure PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

const SAMPLE_POLICY = `Eligibility for Small Business Grant (SBG-2024)
1. Applicant must be a registered business entity in the state.
2. The business must have fewer than 50 full-time employees.
3. Annual revenue must not exceed $2,000,000.
4. Businesses operating in the tobacco or gambling sectors are strictly ineligible.

Application Process:
- Step 1: Submit online application with tax returns.
- Step 2: Initial screening by the Department of Commerce.
- Step 3: If screening passes, a field audit is scheduled. If it fails, the application is rejected.
- Step 4: After audit, the Grant Committee makes a final decision.
- Step 5: Disbursement of funds within 30 days of approval.`;

export default function App() {
  const [policyText, setPolicyText] = useState('');
  const [isExtracting, setIsExtracting] = useState(false);
  const [workflow, setWorkflow] = useState<ExtractedWorkflow | null>(null);
  const [activeTab, setActiveTab] = useState<'workflow' | 'rules' | 'validator'>('workflow');
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Validator state
  const [caseDetails, setCaseDetails] = useState('');
  const [isValidating, setIsValidating] = useState(false);
  const [validationResult, setValidationResult] = useState<{
    isValid: boolean;
    violations: string[];
    explanation: string;
  } | null>(null);

  const extractTextFromPDF = async (file: File) => {
    setIsUploading(true);
    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      let fullText = '';
      
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        const pageText = textContent.items
          .map((item: any) => item.str)
          .join(' ');
        fullText += pageText + '\n';
      }
      
      setPolicyText(fullText);
    } catch (error) {
      console.error("PDF extraction failed", error);
      alert("Failed to read PDF file. Please try another file or paste text manually.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type === 'application/pdf') {
      extractTextFromPDF(file);
    } else if (file) {
      alert("Please upload a PDF file.");
    }
  };

  const handleExtract = async () => {
    if (!policyText.trim()) return;
    setIsExtracting(true);
    try {
      const result = await extractWorkflowFromPolicy(policyText);
      setWorkflow(result);
      setActiveTab('workflow');
    } catch (error) {
      console.error(error);
      alert("Failed to extract workflow. Please try again.");
    } finally {
      setIsExtracting(false);
    }
  };

  const handleValidate = async () => {
    if (!workflow || !caseDetails.trim()) return;
    setIsValidating(true);
    try {
      const result = await validateCaseAgainstRules(workflow, caseDetails);
      setValidationResult(result);
    } catch (error) {
      console.error(error);
      alert("Validation failed.");
    } finally {
      setIsValidating(false);
    }
  };

  return (
    <div className="min-h-screen bg-freeze-purple text-slate-900 font-sans">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-md border-b border-medium-purple/30 px-8 py-4 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="bg-purple-pain p-2.5 rounded-xl shadow-lg shadow-purple-pain/20">
              <Workflow className="text-white w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-slate-900">GovPolicy <span className="text-purple-pain">Engine</span></h1>
              <p className="text-[10px] text-heavy-purple font-bold uppercase tracking-[0.2em]">Knowledge-to-Workflow</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setPolicyText(SAMPLE_POLICY)}
              className="text-sm font-bold text-purple-pain hover:text-heavy-purple transition-colors px-4 py-2 rounded-lg hover:bg-medium-purple/10"
            >
              Load Sample
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Input */}
        <div className="lg:col-span-4 space-y-6">
          <section className="bg-white rounded-[2rem] border border-medium-purple/20 shadow-xl shadow-purple-pain/5 overflow-hidden">
            <div className="p-6 border-b border-medium-purple/10 bg-medium-purple/5">
              <div className="flex items-center gap-2 mb-1">
                <FileText className="w-4 h-4 text-purple-pain" />
                <h2 className="text-xs font-bold uppercase tracking-widest text-heavy-purple">Policy Document</h2>
              </div>
              <p className="text-[11px] text-slate-500 font-medium">Upload PDF or paste policy text</p>
            </div>
            <div className="p-6 space-y-4">
              {/* PDF Upload Zone */}
              <div 
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  "border-2 border-dashed rounded-2xl p-8 flex flex-col items-center justify-center gap-4 cursor-pointer transition-all duration-300",
                  isUploading 
                    ? "bg-ice-cold/10 border-ice-cold" 
                    : "bg-freeze-purple/30 border-medium-purple/40 hover:border-purple-pain hover:bg-white hover:shadow-inner"
                )}
              >
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleFileUpload} 
                  accept=".pdf" 
                  className="hidden" 
                />
                <div className={cn(
                  "w-14 h-14 rounded-2xl flex items-center justify-center transition-transform duration-300",
                  isUploading ? "bg-ice-cold text-white animate-pulse" : "bg-medium-purple/20 text-purple-pain group-hover:scale-110"
                )}>
                  {isUploading ? (
                    <Loader2 className="w-7 h-7 animate-spin" />
                  ) : (
                    <FileUp className="w-7 h-7" />
                  )}
                </div>
                <div className="text-center">
                  <p className="text-sm font-bold text-slate-800">
                    {isUploading ? "Extracting Knowledge..." : "Upload Policy PDF"}
                  </p>
                  <p className="text-xs text-heavy-purple font-medium mt-1">Click to browse your files</p>
                </div>
              </div>

              <div className="relative py-2">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-medium-purple/20" />
                </div>
                <div className="relative flex justify-center text-[10px] uppercase font-bold tracking-widest">
                  <span className="bg-white px-3 text-medium-purple">or manual input</span>
                </div>
              </div>

              <textarea
                value={policyText}
                onChange={(e) => setPolicyText(e.target.value)}
                placeholder="Paste policy document here..."
                className="w-full h-48 p-4 text-sm bg-freeze-purple/20 border border-medium-purple/20 rounded-2xl focus:ring-4 focus:ring-purple-pain/10 focus:border-purple-pain transition-all resize-none outline-none font-mono text-slate-700"
              />
              <button
                onClick={handleExtract}
                disabled={isExtracting || !policyText.trim()}
                className="w-full py-4 bg-purple-pain text-white rounded-2xl font-bold flex items-center justify-center gap-3 hover:bg-purple-pain/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-xl shadow-purple-pain/20 active:scale-[0.98]"
              >
                {isExtracting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Analyzing Policy...
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    Generate Workflow
                  </>
                )}
              </button>
            </div>
          </section>

          {workflow && (
            <section className="bg-white rounded-[2rem] border border-medium-purple/20 shadow-xl shadow-purple-pain/5 overflow-hidden">
              <div className="p-6 border-b border-medium-purple/10 bg-medium-purple/5">
                <div className="flex items-center gap-2 mb-1">
                  <Database className="w-4 h-4 text-purple-pain" />
                  <h2 className="text-xs font-bold uppercase tracking-widest text-heavy-purple">Extracted Entities</h2>
                </div>
              </div>
              <div className="p-6 flex flex-wrap gap-2">
                {workflow.entities.map((entity, i) => (
                  <span key={i} className="px-3 py-1.5 bg-medium-purple/10 text-purple-pain text-[11px] font-bold rounded-xl border border-medium-purple/20">
                    {entity}
                  </span>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right Column: Output */}
        <div className="lg:col-span-8 space-y-6">
          {!workflow ? (
            <div className="h-full min-h-[600px] flex flex-col items-center justify-center text-center p-12 border-2 border-dashed border-medium-purple/30 rounded-[3rem] bg-white/50 backdrop-blur-sm">
              <div className="bg-medium-purple/20 p-8 rounded-[2rem] mb-8 shadow-inner">
                <Workflow className="w-16 h-16 text-purple-pain/40" />
              </div>
              <h3 className="text-2xl font-black text-slate-800 mb-4 tracking-tight">Ready for Analysis</h3>
              <p className="text-heavy-purple max-w-md mx-auto leading-relaxed font-medium">
                Upload a policy PDF or paste text on the left. Our AI will transform unstructured rules into a visual, actionable workflow engine.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Tabs */}
              <div className="flex bg-white/80 backdrop-blur-sm p-1.5 rounded-[1.5rem] border border-medium-purple/20 shadow-lg shadow-purple-pain/5 w-fit">
                {[
                  { id: 'workflow', label: 'Workflow Graph', icon: Workflow },
                  { id: 'rules', label: 'Policy Rules', icon: CheckCircle2 },
                  { id: 'validator', label: 'Case Validator', icon: Search },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={cn(
                      "flex items-center gap-2 px-6 py-3 rounded-2xl text-sm font-bold transition-all duration-300",
                      activeTab === tab.id 
                        ? "bg-purple-pain text-white shadow-lg shadow-purple-pain/30" 
                        : "text-heavy-purple hover:bg-medium-purple/10 hover:text-purple-pain"
                    )}
                  >
                    <tab.icon className="w-4 h-4" />
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Tab Content */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.3, ease: "easeOut" }}
                  className="bg-white rounded-[2.5rem] border border-medium-purple/20 shadow-2xl shadow-purple-pain/10 overflow-hidden"
                >
                  {activeTab === 'workflow' && (
                    <div className="p-8 space-y-8">
                      <div className="flex justify-between items-end">
                        <div>
                          <h3 className="text-2xl font-black text-slate-900 tracking-tight">Visual Workflow</h3>
                          <p className="text-sm text-heavy-purple font-medium">Interactive decision tree extracted from policy</p>
                        </div>
                      </div>
                      <div className="rounded-[2rem] overflow-hidden border border-medium-purple/10 bg-freeze-purple/10">
                        <WorkflowGraph workflow={workflow} />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {workflow.nodes.map(node => (
                          <div key={node.id} className="p-5 rounded-[1.5rem] border border-medium-purple/10 bg-freeze-purple/20 flex gap-5 hover:border-purple-pain/30 transition-colors group">
                            <div className={cn(
                              "w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-sm transition-transform group-hover:scale-110",
                              node.type === 'start' ? "bg-green-100 text-green-600" :
                              node.type === 'end' ? "bg-red-100 text-red-600" :
                              node.type === 'decision' ? "bg-amber-100 text-amber-600" :
                              "bg-purple-pain/10 text-purple-pain"
                            )}>
                              {node.type === 'start' ? <Play className="w-6 h-6 fill-current" /> :
                               node.type === 'end' ? <X className="w-6 h-6" /> :
                               node.type === 'decision' ? <AlertCircle className="w-6 h-6" /> :
                               <ChevronRight className="w-6 h-6" />}
                            </div>
                            <div>
                              <h4 className="text-base font-bold text-slate-900">{node.label}</h4>
                              <p className="text-xs text-heavy-purple mt-1.5 leading-relaxed font-medium">{node.description}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeTab === 'rules' && (
                    <div className="p-8">
                      <div className="mb-8">
                        <h3 className="text-2xl font-black text-slate-900 tracking-tight">Rules Engine</h3>
                        <p className="text-sm text-heavy-purple font-medium">Formal logic derived from policy text</p>
                      </div>
                      <div className="space-y-4">
                        {workflow.rules.map((rule, i) => (
                          <div key={rule.id} className="group p-8 rounded-[2rem] border border-medium-purple/10 bg-freeze-purple/20 hover:border-purple-pain/40 hover:bg-white transition-all duration-300">
                            <div className="flex items-start justify-between mb-4">
                              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-purple-pain bg-purple-pain/10 px-3 py-1 rounded-full">Rule {String(i + 1).padStart(2, '0')}</span>
                            </div>
                            <h4 className="text-lg font-extrabold text-slate-900 mb-6 leading-tight">{rule.rule}</h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                              <div className="space-y-2">
                                <p className="text-[10px] font-black text-heavy-purple uppercase tracking-widest">Condition</p>
                                <div className="p-4 rounded-xl bg-white border border-medium-purple/10 text-sm text-slate-700 font-medium italic">
                                  "{rule.condition}"
                                </div>
                              </div>
                              <div className="space-y-2">
                                <p className="text-[10px] font-black text-heavy-purple uppercase tracking-widest">Consequence</p>
                                <div className="p-4 rounded-xl bg-purple-pain/5 border border-purple-pain/10 text-sm text-purple-pain font-bold">
                                  {rule.consequence}
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeTab === 'validator' && (
                    <div className="p-8">
                      <div className="mb-8">
                        <h3 className="text-2xl font-black text-slate-900 tracking-tight">Case Validator</h3>
                        <p className="text-sm text-heavy-purple font-medium">Test specific case details against the policy rules</p>
                      </div>
                      
                      <div className="space-y-8">
                        <div className="space-y-3">
                          <label className="text-[10px] font-black text-heavy-purple uppercase tracking-[0.2em]">Case Details</label>
                          <textarea
                            value={caseDetails}
                            onChange={(e) => setCaseDetails(e.target.value)}
                            placeholder="Describe the case scenario in detail..."
                            className="w-full h-40 p-6 text-sm bg-freeze-purple/20 border border-medium-purple/20 rounded-[2rem] focus:ring-4 focus:ring-purple-pain/10 focus:border-purple-pain outline-none transition-all text-slate-700 font-medium"
                          />
                        </div>

                        <button
                          onClick={handleValidate}
                          disabled={isValidating || !caseDetails.trim()}
                          className="px-10 py-4 bg-purple-pain text-white rounded-2xl font-black flex items-center gap-3 hover:bg-purple-pain/90 disabled:opacity-50 transition-all shadow-xl shadow-purple-pain/30 active:scale-95"
                        >
                          {isValidating ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
                          Validate Compliance
                        </button>

                        {validationResult && (
                          <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            className={cn(
                              "mt-8 p-10 rounded-[3rem] border-4",
                              validationResult.isValid 
                                ? "bg-green-50/50 border-green-200 shadow-xl shadow-green-500/5" 
                                : "bg-red-50/50 border-red-200 shadow-xl shadow-red-500/5"
                            )}
                          >
                            <div className="flex items-center gap-6 mb-8">
                              <div className={cn(
                                "w-16 h-16 rounded-[1.5rem] flex items-center justify-center shadow-lg",
                                validationResult.isValid ? "bg-green-500 text-white shadow-green-200" : "bg-red-500 text-white shadow-red-200"
                              )}>
                                {validationResult.isValid ? <CheckCircle2 className="w-8 h-8" /> : <AlertCircle className="w-8 h-8" />}
                              </div>
                              <div>
                                <h4 className={cn(
                                  "text-2xl font-black tracking-tight",
                                  validationResult.isValid ? "text-green-900" : "text-red-900"
                                )}>
                                  {validationResult.isValid ? "Compliant" : "Non-Compliant"}
                                </h4>
                                <p className={cn(
                                  "text-sm font-bold",
                                  validationResult.isValid ? "text-green-600" : "text-red-600"
                                )}>
                                  Checked against {workflow.rules.length} policy rules
                                </p>
                              </div>
                            </div>

                            <div className="space-y-8">
                              {!validationResult.isValid && validationResult.violations.length > 0 && (
                                <div className="space-y-4">
                                  <p className="text-[10px] font-black text-red-400 uppercase tracking-[0.2em]">Identified Violations</p>
                                  <ul className="space-y-3">
                                    {validationResult.violations.map((v, i) => (
                                      <li key={i} className="flex items-start gap-3 text-sm text-red-800 font-bold bg-red-100/50 p-4 rounded-2xl border border-red-200">
                                        <AlertCircle className="w-5 h-5 shrink-0 text-red-500" />
                                        {v}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                              
                              <div className="space-y-4">
                                <p className={cn(
                                  "text-[10px] font-black uppercase tracking-[0.2em]",
                                  validationResult.isValid ? "text-green-400" : "text-red-400"
                                )}>Detailed Analysis</p>
                                <div className={cn(
                                  "text-base leading-relaxed font-medium p-6 rounded-[2rem] bg-white/50 border",
                                  validationResult.isValid ? "text-green-800 border-green-100" : "text-red-800 border-red-100"
                                )}>
                                  <div className="markdown-body">
                                    <ReactMarkdown>{validationResult.explanation}</ReactMarkdown>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </div>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="max-w-7xl mx-auto px-8 py-16 border-t border-medium-purple/20 mt-16">
        <div className="flex flex-col md:flex-row justify-between items-center gap-8">
          <div className="flex items-center gap-3 opacity-40 grayscale">
            <div className="bg-purple-pain p-1.5 rounded-lg">
              <Workflow className="w-4 h-4 text-white" />
            </div>
            <span className="text-sm font-black tracking-tighter text-slate-900 uppercase">GovPolicy Engine</span>
          </div>
          <div className="flex gap-10 text-xs font-black text-heavy-purple uppercase tracking-widest">
            <a href="#" className="hover:text-purple-pain transition-colors">Docs</a>
            <a href="#" className="hover:text-purple-pain transition-colors">Privacy</a>
            <a href="#" className="hover:text-purple-pain transition-colors">Security</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
