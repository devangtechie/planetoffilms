import React, { useState } from "react";
import { Poll } from "../types";
import { CheckCircle2, Clock, ChevronRight } from "lucide-react";
import { castVote } from "../lib/api";

interface PollsViewProps {
  polls: Poll[];
  onRefreshData: () => void;
}

export default function PollsView({ polls, onRefreshData }: PollsViewProps) {
  const [selectedOptions, setSelectedOptions] = useState<{ [pollId: string]: string }>({});
  const [votedPollIds, setVotedPollIds] = useState<string[]>([]);
  const [votingLoaderId, setVotingLoaderId] = useState<string | null>(null);

  const activePolls = polls.filter((p) => p.status === "active");
  const pastPolls = polls.filter((p) => p.status === "past");

  const handleVoteSubmit = async (pollId: string) => {
    const selectedOptionId = selectedOptions[pollId];
    if (!selectedOptionId) return;

    setVotingLoaderId(pollId);
    const res = await castVote(pollId, selectedOptionId);
    setVotingLoaderId(null);

    if (res) {
      setVotedPollIds([...votedPollIds, pollId]);
      onRefreshData();
    }
  };

  return (
    <div className="animate-fade-in space-y-12 pb-16">
      {/* ─── MASTHEAD HEADER ─── */}
      <div className="pb-5 mb-10 max-w-4xl mx-auto text-center border-b border-[#2A2A2A]">
        <span className="kicker text-accent tracking-[0.25em] mb-2 block uppercase font-bold text-xs">
          Reader Consensus & Industry Debates
        </span>
        <h1 className="masthead-title text-4xl md:text-5xl lg:text-6xl text-white font-black mb-3 tracking-tight">
          Industry Polls
        </h1>
        <p className="font-serif text-[#DDD9D0] text-base md:text-lg max-w-2xl mx-auto leading-relaxed font-normal">
          Gauge the consensus of our global readership on pivotal cinematic topics, awards forecasts, and industry controversies.
        </p>
        <div className="mag-rule bg-accent mx-auto mt-6" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-10 max-w-[1400px] mx-auto items-start">
        {/* Active Polls (Spans 8) */}
        <div className="xl:col-span-8 space-y-8">
          <div className="border-b border-[#2A2A2A] pb-3 mb-6 flex items-center justify-between">
            <h3 className="masthead-title text-2xl md:text-3xl text-white font-black">Active Ballots</h3>
            <span className="kicker text-accent text-xs uppercase font-mono font-bold">
              {activePolls.length} Open Ballot{activePolls.length === 1 ? "" : "s"}
            </span>
          </div>

          {activePolls.length === 0 ? (
            <div className="border border-[#26262F] bg-[#121216] p-12 text-center text-[#CCC] font-serif italic text-lg rounded-sm">
              No active polls available at this time. Check back soon for the next ballot.
            </div>
          ) : (
            activePolls.map((poll) => {
              const hasVoted = votedPollIds.includes(poll.id);
              const optionSelected = selectedOptions[poll.id];

              return (
                <div key={poll.id} className="border border-[#26262F] bg-[#121216] p-6 sm:p-10 space-y-6 shadow-2xl rounded-sm text-white">
                  <div className="flex justify-between items-center kicker text-xs border-b border-[#26262F] pb-3">
                    <span className="text-accent font-bold uppercase tracking-wider">Current Ballot</span>
                    <span className="flex items-center text-[#AAA] font-mono">
                      <Clock className="w-3.5 h-3.5 mr-1.5 text-accent" />
                      Ends {new Date(poll.endDate).toLocaleDateString()}
                    </span>
                  </div>

                  {poll.image && (
                    <div className="w-full aspect-[16/9] bg-[#181820] border border-[#26262F] overflow-hidden rounded-sm">
                      <img src={poll.image} alt={poll.question} className="w-full h-full object-cover" />
                    </div>
                  )}

                  <h4 className="font-display font-bold italic text-2xl sm:text-3xl leading-snug text-white">
                    {poll.question}
                  </h4>

                  {hasVoted ? (
                    <div className="bg-[#181820] border border-[#2E2E3A] p-6 sm:p-8 space-y-6 rounded-sm">
                      <div className="flex items-center space-x-2 text-green-400 kicker font-bold text-xs uppercase">
                        <CheckCircle2 className="w-4 h-4 text-green-400" />
                        <span>Vote Recorded Successfully</span>
                      </div>

                      <div className="space-y-5">
                        {poll.options.map((opt) => {
                          const pct = poll.totalVotes > 0 ? Math.round((opt.votes / poll.totalVotes) * 100) : 0;
                          return (
                            <div key={opt.id} className="space-y-2">
                              <div className="flex justify-between font-sans text-sm text-white font-medium">
                                <span>
                                  {opt.text}{" "}
                                  {opt.id === optionSelected && (
                                    <span className="text-accent ml-2 kicker text-xs">(Your Choice)</span>
                                  )}
                                </span>
                                <span className="font-mono font-bold text-accent">{pct}%</span>
                              </div>
                              <div className="w-full bg-[#2A2A35] h-2 rounded-full overflow-hidden">
                                <div
                                  className="bg-accent h-full transition-all duration-1000"
                                  style={{ width: `${pct}%` }}
                                ></div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <p className="kicker text-[#CCC] pt-3 border-t border-[#2E2E3A] text-xs font-mono">
                        Total Verified Participants: {poll.totalVotes}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      <div className="space-y-3">
                        {poll.options.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setSelectedOptions((prev) => ({ ...prev, [poll.id]: opt.id }))}
                            className={`w-full text-left p-4 border transition-all rounded-sm flex items-center justify-between cursor-pointer ${
                              optionSelected === opt.id
                                ? "border-accent bg-[#1F1E28] text-white shadow-md ring-1 ring-accent"
                                : "border-[#2A2A35] bg-[#181820] text-[#E0E0E0] hover:border-[#555] hover:bg-[#1E1E26]"
                            }`}
                          >
                            <div className="flex items-center">
                              <div
                                className={`w-4 h-4 rounded-full border flex items-center justify-center mr-3.5 flex-shrink-0 ${
                                  optionSelected === opt.id ? "border-accent" : "border-[#555]"
                                }`}
                              >
                                {optionSelected === opt.id && <div className="w-2 h-2 rounded-full bg-accent" />}
                              </div>
                              <span className="font-sans text-sm sm:text-base font-medium text-white">{opt.text}</span>
                            </div>
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleVoteSubmit(poll.id)}
                        disabled={!optionSelected || votingLoaderId === poll.id}
                        className={`w-full py-3.5 text-center kicker uppercase font-bold text-xs tracking-wider transition-all flex justify-center items-center rounded-sm ${
                          !optionSelected
                            ? "bg-[#252530] text-[#777] cursor-not-allowed border border-[#333]"
                            : "bg-accent text-black hover:bg-white hover:text-black shadow-lg cursor-pointer font-black"
                        }`}
                      >
                        {votingLoaderId === poll.id ? (
                          <span className="flex items-center">
                            <span className="w-4 h-4 border-2 border-black/20 border-t-black rounded-full animate-spin mr-2"></span>
                            Recording Ballot...
                          </span>
                        ) : (
                          "Cast Your Vote"
                        )}
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Past Polls Sidebar (Spans 4) */}
        <div className="xl:col-span-4 space-y-6">
          <div className="border-b border-[#2A2A2A] pb-3 mb-6 flex items-center justify-between">
            <h3 className="masthead-title text-2xl text-white font-black">Past Results</h3>
            <span className="kicker text-[#CCC] text-xs font-mono">{pastPolls.length} Archived</span>
          </div>

          <div className="space-y-6">
            {pastPolls.length === 0 ? (
              <div className="border border-[#26262F] bg-[#121216] p-6 text-center text-[#CCC] font-serif italic text-sm rounded-sm">
                Archived ballots will appear here once active polls conclude.
              </div>
            ) : (
              pastPolls.map((poll) => (
                <div key={poll.id} className="bg-[#121216] border border-[#26262F] p-5 space-y-4 rounded-sm shadow-md">
                  <div className="flex justify-between items-center kicker text-xs text-[#CCC] font-mono border-b border-[#222] pb-2">
                    <span>Concluded: {new Date(poll.endDate).toLocaleDateString()}</span>
                    <span className="text-accent font-bold">{poll.totalVotes} Votes</span>
                  </div>

                  {poll.image && (
                    <div className="w-full aspect-[16/9] bg-[#181820] border border-[#26262F] overflow-hidden rounded-sm">
                      <img src={poll.image} alt={poll.question} className="w-full h-full object-cover" />
                    </div>
                  )}

                  <h4 className="font-serif font-bold text-base sm:text-lg leading-snug text-white">
                    {poll.question}
                  </h4>

                  <div className="space-y-3">
                    {poll.options.map((opt) => {
                      const maxVotes = Math.max(...poll.options.map((o) => o.votes));
                      const isWinner = opt.votes === maxVotes && opt.votes > 0;
                      const pct = poll.totalVotes > 0 ? Math.round((opt.votes / poll.totalVotes) * 100) : 0;

                      return (
                        <div key={opt.id} className="space-y-1">
                          <div className="flex justify-between font-sans text-xs">
                            <span className={isWinner ? "font-bold text-white" : "text-[#AAA]"}>
                              {opt.text}
                            </span>
                            <span className={isWinner ? "font-bold text-accent font-mono" : "text-[#CCC] font-mono"}>
                              {pct}%
                            </span>
                          </div>
                          <div className="w-full bg-[#222] h-1.5 rounded-full overflow-hidden">
                            <div
                              className={`h-full ${isWinner ? "bg-accent" : "bg-[#444]"}`}
                              style={{ width: `${pct}%` }}
                            ></div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
